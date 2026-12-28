import { AuthView, type Search } from "@/components/auth-view";
export const dynamic = "force-dynamic";
export const metadata = { title: "비밀번호 재설정" };
export default function Forgot({ searchParams }: { searchParams: Search }) {
  return <AuthView mode="forgot" searchParams={searchParams} />;
}
