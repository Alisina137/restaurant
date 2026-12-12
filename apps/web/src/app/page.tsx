"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {t} from "@dineflow/shared";
import {useAuthLocale} from "@/components/ui/auth-ui";
import { getContext,api } from "@/lib/context";
export default function RootPage() {
  const router = useRouter();const {locale}=useAuthLocale();
  useEffect(() => {
    let active = true;
    api("/api/customer/me").then(()=>{if(active)router.replace("/customer");}).catch(()=>getContext().then((c) => { if (active) router.replace(c.role==="waiter"?"/mobile-access":c.defaultRoute); })
      .catch(() => { if (active) router.replace("/login"); }));
    return () => { active = false; };
  }, [router]);
  return <main className="center-viewport"><div className="spinner" role="status" aria-label={t(locale,"loading")} /></main>;
}
