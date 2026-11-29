import Analytics from "@/components/admin/Analytics";
import { isAdminRequest } from "@/lib/auth";
import LoginScreen from "@/components/admin/LoginScreen";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "選務透明度實測統計報表｜2027 立委補選開票即時監察",
  robots: { index: false, follow: false },
};

export default async function ReportPage() {
  const authed = await isAdminRequest();
  if (!authed) return <LoginScreen />;
  return <Analytics />;
}
