import { AuthView, type Search } from "@/components/auth-view";
export const dynamic = "force-dynamic";
export const metadata = { title: "새 비밀번호" };
export default function Reset({ searchParams }: { searchParams: Search }) {
  return <AuthView mode="reset" searchParams={searchParams} />;
}
