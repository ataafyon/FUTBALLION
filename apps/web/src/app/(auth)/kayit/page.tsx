import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata = { title: "Üye ol" };

export default function SignUpPage() {
  return <AuthForm mode="signUp" />;
}
