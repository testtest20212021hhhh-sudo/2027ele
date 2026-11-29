import LoginScreen from "@/components/admin/LoginScreen";
import WarRoom from "@/components/admin/WarRoom";
import { isAdminRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "值班戰情室｜2027 立委補選開票即時監察",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const authed = await isAdminRequest();
  if (!authed) return <LoginScreen />;
  return <WarRoom />;
}
