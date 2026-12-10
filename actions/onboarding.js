
"use server";

import { currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";

export const completeOnboarding = async (data) => {
  try {
    const user = await currentUser();

    if (!user) {
      throw new Error("Unauthorized");
    }

    const {
      role,
      title,
      company,
      yearsExp,
      bio,
      categories,
    } = data;

    if (!["INTERVIEWEE", "INTERVIEWER"].includes(role)) {
      throw new Error("Invalid role");
    }

    if (role === "INTERVIEWER") {
      if (
        !title?.trim() ||
        !company?.trim() ||
        !yearsExp ||
        !bio?.trim() ||
        !categories?.length
      ) {
        throw new Error("Please fill in all required fields");
      }
    }

    const email =
      user.emailAddresses?.[0]?.emailAddress || "";

    const name =
      `${user.firstName || ""} ${user.lastName || ""}`.trim();

    const profileData = {
      role,
      ...(role === "INTERVIEWER" && {
        title: title.trim(),
        company: company.trim(),
        yearsExp: Number(yearsExp),
        bio: bio.trim(),
        categories,
      }),
    };

    await db.user.upsert({
      where: {
        clerkUserId: user.id,
      },

      update: profileData,

      create: {
        clerkUserId: user.id,
        email,
        name,
        imageUrl: user.imageUrl,
        ...profileData,
      },
    });

    return {
      success: true,
      role,
    };

  } catch (error) {
    console.error("Onboarding error:", error);

    throw new Error(
      error.message || "Something went wrong. Please try again."
    );
  }
};
