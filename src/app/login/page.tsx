import { AuthView, type Search } from "@/components/auth-view";
export const dynamic = "force-dynamic";
export const metadata = { title: "로그인" };
export default function Login({ searchParams }: { searchParams: Search }) {
  return <AuthView mode="login" searchParams={searchParams} />;
}
