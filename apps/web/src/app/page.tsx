"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getContext,api } from "@/lib/context";
export default function RootPage() {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    api("/api/customer/me").then(()=>{if(active)router.replace("/customer");}).catch(()=>getContext().then((c) => { if (active) router.replace(c.role==="waiter"?"/mobile-access":c.defaultRoute); })
      .catch(() => { if (active) router.replace("/login"); }));
    return () => { active = false; };
  }, [router]);
  return <main className="center-viewport"><div className="spinner" aria-label="Loading" /></main>;
}
