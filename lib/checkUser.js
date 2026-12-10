
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "./prisma";

const PLAN_CREDITS = {
  pro: 15,
  starter: 5,
  free: 1,
};

const getCurrentPlan = async () => {
  const { has } = await auth();

  if (has({ plan: "pro" })) return "pro";
  if (has({ plan: "starter" })) return "starter";

  return "free";
};

const shouldAllocateCredits = (dbUser, currentPlan) => {
  if (dbUser.currentPlan !== currentPlan) return true;

  if (!dbUser.creditsLastAllocatedAt) return true;

  const now = new Date();
  const last = new Date(dbUser.creditsLastAllocatedAt);

  return (
    now.getFullYear() > last.getFullYear() ||
    (now.getFullYear() === last.getFullYear() &&
      now.getMonth() > last.getMonth())
  );
};

export const checkUser = async () => {
  try {
    const user = await currentUser();

    if (!user) return null;

    const currentPlan = await getCurrentPlan();
    const credits = PLAN_CREDITS[currentPlan];

    const email =
      user.emailAddresses?.find(
        (item) => item.id === user.primaryEmailAddressId
      )?.emailAddress ||
      user.emailAddresses?.[0]?.emailAddress;

    if (!email) {
      throw new Error("User email not found");
    }

    const name = `${user.firstName || ""} ${
      user.lastName || ""
    }`.trim();

    const userData = {
      clerkUserId: user.id,
      name,
      imageUrl: user.imageUrl,
      email,
    };

    // Find user using Clerk ID
    let dbUser = await db.user.findUnique({
      where: {
        clerkUserId: user.id,
      },
    });

    // Find existing user using email
    if (!dbUser) {
      dbUser = await db.user.findUnique({
        where: {
          email,
        },
      });

      if (dbUser) {
        dbUser = await db.user.update({
          where: {
            id: dbUser.id,
          },
          data: userData,
        });
      } else {
        // Create new user
        try {
          dbUser = await db.user.create({
            data: {
              ...userData,
              credits: 1,
              currentPlan,
              creditsLastAllocatedAt: new Date(),
            },
          });
        } catch (error) {
          if (error.code !== "P2002") throw error;

          dbUser = await db.user.findUnique({
            where: {
              clerkUserId: user.id,
            },
          });

          if (!dbUser) {
            dbUser = await db.user.findUnique({
              where: {
                email,
              },
            });
          }

          if (!dbUser) throw error;
        }
      }
    }

    // Update profile information
    if (
      dbUser.clerkUserId !== user.id ||
      dbUser.name !== name ||
      dbUser.imageUrl !== user.imageUrl
    ) {
      dbUser = await db.user.update({
        where: {
          id: dbUser.id,
        },
        data: userData,
      });
    }

    // Interviewer: ensure at least 1 initial credit
    if (dbUser.role === "INTERVIEWER") {
      if ((dbUser.credits ?? 0) < 1) {
        dbUser = await db.user.update({
          where: {
            clerkUserId: user.id,
          },
          data: {
            credits: 1,
          },
        });
      }

      return dbUser;
    }

    // Allocate monthly credits to interviewees
    if (shouldAllocateCredits(dbUser, currentPlan)) {
      dbUser = await db.user.update({
        where: {
          clerkUserId: user.id,
        },
        data: {
          credits: (dbUser.credits ?? 0) + credits,
          currentPlan,
          creditsLastAllocatedAt: new Date(),
        },
      });
    }

    return dbUser;
  } catch (error) {
    console.error("checkUser error:", error);
    return null;
  }
};
