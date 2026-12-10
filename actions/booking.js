
"use server";

import { currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";
import { StreamClient } from "@stream-io/node-sdk";
import { revalidatePath } from "next/cache";
import { request } from "@arcjet/next";
import { createRateLimiter, checkRateLimit } from "@/lib/arcjet";

// Maximum 5 booking attempts per hour in production.
const bookingLimiter = createRateLimiter({
  refillRate: 2,
  interval: "1h",
  capacity: 5,
});

export const getInterviewerProfile = async (interviewerId) => {
  try {
    const interviewer = await db.user.findUnique({
      where: {
        id: interviewerId,
        role: "INTERVIEWER",
      },
      select: {
        id: true,
        name: true,
        imageUrl: true,
        title: true,
        company: true,
        yearsExp: true,
        bio: true,
        categories: true,
        creditRate: true,
        availabilities: {
          where: { status: "AVAILABLE" },
          select: {
            startTime: true,
            endTime: true,
          },
          take: 1,
        },
        bookingsAsInterviewer: {
          where: { status: "SCHEDULED" },
          select: {
            startTime: true,
            endTime: true,
          },
        },
      },
    });

    return interviewer ?? null;
  } catch (err) {
    console.error("getInterviewerProfile error:", err);
    throw new Error("Failed to fetch interviewer profile");
  }
};

export const bookSlot = async ({
  interviewerId,
  startTime,
  endTime,
}) => {
  const user = await currentUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  // Arcjet rate limiting.
  if (process.env.NODE_ENV === "production") {
    const req = await request();

    const rateLimitError = await checkRateLimit(
      bookingLimiter,
      req,
      user.id
    );

    if (rateLimitError) {
      throw new Error(rateLimitError);
    }
  }

  // Fetch interviewee and interviewer.
  const [dbUser, interviewer] = await Promise.all([
    db.user.findUnique({
      where: {
        clerkUserId: user.id,
      },
    }),
    db.user.findUnique({
      where: {
        id: interviewerId,
      },
    }),
  ]);

  if (!dbUser || dbUser.role !== "INTERVIEWEE") {
    throw new Error("Only interviewees can book sessions");
  }

  if (!interviewer || interviewer.role !== "INTERVIEWER") {
    throw new Error("Interviewer not found");
  }

  const credits = interviewer.creditRate ?? 10;

  if (dbUser.credits < credits) {
    throw new Error(
      "Insufficient credits. Please upgrade your plan."
    );
  }

  // Validate booking time.
  const bookingStart = new Date(startTime);
  const bookingEnd = new Date(endTime);

  if (
    Number.isNaN(bookingStart.getTime()) ||
    Number.isNaN(bookingEnd.getTime()) ||
    bookingStart >= bookingEnd
  ) {
    throw new Error("Invalid booking time");
  }

  // Check slot availability.
  const conflict = await db.booking.findFirst({
    where: {
      interviewerId,
      status: "SCHEDULED",
      startTime: {
        lt: bookingEnd,
      },
      endTime: {
        gt: bookingStart,
      },
    },
  });

  if (conflict) {
    throw new Error(
      "This slot was just booked. Please pick another."
    );
  }

  // Create Stream video call.
  let streamCallId;

  try {
    const streamApiKey =
      process.env.NEXT_PUBLIC_STREAM_API_KEY;

    const streamSecretKey =
      process.env.STREAM_SECRET_KEY;

    if (!streamApiKey || !streamSecretKey) {
      throw new Error(
        "Stream API Key or Secret Key is missing. Check environment variables."
      );
    }

    const streamClient = new StreamClient(
      streamApiKey.trim(),
      streamSecretKey.trim()
    );

    // Register users in Stream.
    await streamClient.upsertUsers([
      {
        id: dbUser.clerkUserId,
        name: dbUser.name ?? "Interviewee",
        image: dbUser.imageUrl ?? undefined,
        role: "user",
      },
      {
        id: interviewer.clerkUserId,
        name: interviewer.name ?? "Interviewer",
        image: interviewer.imageUrl ?? undefined,
        role: "user",
      },
    ]);

    // Generate unique call ID.
    streamCallId = `interview_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 9)}`;

    const call = streamClient.video.call(
      "default",
      streamCallId
    );

    await call.getOrCreate({
      data: {
        created_by_id: dbUser.clerkUserId,
        members: [
          {
            user_id: dbUser.clerkUserId,
            role: "host",
          },
          {
            user_id: interviewer.clerkUserId,
            role: "host",
          },
        ],
        settings_override: {
          recording: {
            mode: "available",
            quality: "1080p",
          },
          screensharing: {
            enabled: true,
          },
          transcription: {
            mode: "auto-on",
          },
        },
      },
    });
  } catch (err) {
    console.error(
      "Stream call creation failed:",
      err
    );

    throw new Error(
      `Failed to create video call: ${err.message}`
    );
  }

  // Create booking and deduct credits.
  try {
    const booking = await db.$transaction(async (tx) => {
      const newBooking = await tx.booking.create({
        data: {
          intervieweeId: dbUser.id,
          interviewerId,
          startTime: bookingStart,
          endTime: bookingEnd,
          status: "SCHEDULED",
          creditsCharged: credits,
          streamCallId,
        },
      });

      await tx.creditTransaction.create({
        data: {
          userId: dbUser.id,
          amount: -credits,
          type: "BOOKING_DEDUCTION",
          bookingId: newBooking.id,
        },
      });

      await tx.user.update({
        where: {
          id: dbUser.id,
        },
        data: {
          credits: {
            decrement: credits,
          },
        },
      });

      await tx.user.update({
        where: {
          id: interviewerId,
        },
        data: {
          creditBalance: {
            increment: credits,
          },
        },
      });

      return newBooking;
    });

    revalidatePath(`/interviewers/${interviewerId}`);
    revalidatePath("/dashboard");
    revalidatePath("/appointments");

    return {
      success: true,
      bookingId: booking.id,
      streamCallId,
    };
  } catch (err) {
    console.error("bookSlot transaction failed:", err);

    throw new Error(
      "Booking failed. Please try again."
    );
  }
};
