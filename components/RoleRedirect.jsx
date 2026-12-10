
"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export default function RoleRedirect({ role }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    console.log("Current role:", role, "Current path:", pathname);

    if (!role) return;

    // User has not completed onboarding
    if (role === "UNASSIGNED") {
      if (pathname !== "/onboarding") {
        router.replace("/onboarding");
      }
      return;
    }

    // Interviewer routes
    if (role === "INTERVIEWER") {
      if (pathname === "/onboarding" || pathname === "/explore") {
        router.replace("/dashboard");
      }
      return;
    }

    // Interviewee routes
    if (role === "INTERVIEWEE") {
      if (pathname === "/onboarding" || pathname === "/dashboard") {
        router.replace("/explore");
      }
    }
  }, [role, pathname, router]);

  return null;
}
