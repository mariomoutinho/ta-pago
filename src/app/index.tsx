import { useSession } from "@/features/personal/auth";
import { PersonalDashboard } from "@/components/personal/dashboard";
import { SocialFeed } from "@/components/social/feed";
export default function Home() {
  const { user } = useSession();
  return user?.role === "student" ? <SocialFeed /> : <PersonalDashboard />;
}
