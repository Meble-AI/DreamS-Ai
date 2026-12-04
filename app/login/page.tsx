import AuthPage from "@/components/AuthPage";

export default async function LoginPage({
  searchParams,
}: PageProps<"/login">) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  return <AuthPage mode="login" locationSearch={query.toString()} />;
}
