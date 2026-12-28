import { AuthView, type Search } from "@/components/auth-view";
export const dynamic = "force-dynamic";
export const metadata = { title: "회원가입" };
export default function Signup({ searchParams }: { searchParams: Search }) {
  return <AuthView mode="signup" searchParams={searchParams} />;
}
