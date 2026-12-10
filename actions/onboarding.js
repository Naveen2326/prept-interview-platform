
"use server";

import { currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";

export const completeOnboarding = async (data) => {
  try {
    const user = await currentUser();

    if (!user) {
      throw new Error("Unauthorized. Please login again.");
    }

    const {
      role,
      title,
      company,
      yearsExp,
      bio,
      categories,
    } = data || {};

    if (!["INTERVIEWEE", "INTERVIEWER"].includes(role)) {
      throw new Error("Invalid role selected.");
    }

    if (role === "INTERVIEWER") {
      if (
        !title?.trim() ||
        !company?.trim() ||
        !yearsExp ||
        !bio?.trim() ||
        !Array.isArray(categories) ||
        categories.length === 0
      ) {
        throw new Error("Please fill in all required fields.");
      }
    }

    const email =
      user.primaryEmailAddress?.emailAddress ||
      user.emailAddresses?.[0]?.emailAddress ||
      "";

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

    const savedUser = await db.user.upsert({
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

      select: {
        clerkUserId: true,
        role: true,
      },
    });

    console.log("Onboarding saved:", savedUser);

    return {
      success: true,
      role: savedUser.role,
    };

  } catch (error) {
    console.error("Onboarding error:", error);

    throw new Error(
      error.message || "Something went wrong. Please try again."
    );
  }
};
