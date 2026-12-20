import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { toErrorMessage } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";

// Mirrors the backend login schema: a valid email and a non-empty password.
const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, sessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await login(values);
      toast.success("Signed in");
      navigate(from, { replace: true });
    } catch (error) {
      setServerError(toErrorMessage(error));
    }
  };

  return (
    <div className="animate-fade-up">
      <div className="mb-7 lg:hidden">
        <p className="text-[13px] font-semibold tracking-[-0.015em] text-ink">RelayForge</p>
      </div>

      <h1 className="text-[21px] font-semibold tracking-[-0.025em] text-ink">Sign in</h1>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3">
        Use the account you registered with the RelayForge API.
      </p>

      {sessionMessage && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2 rounded-lg border border-warn/25 bg-warn/10 px-3 py-2.5 text-[12px] leading-relaxed text-warn"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{sessionMessage}</span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2.5 text-[12px] leading-relaxed text-danger"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <Field label="Email" htmlFor="login-email" error={errors.email?.message} required>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            invalid={Boolean(errors.email)}
            {...register("email")}
          />
        </Field>

        <Field label="Password" htmlFor="login-password" error={errors.password?.message} required>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            invalid={Boolean(errors.password)}
            {...register("password")}
          />
        </Field>

        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
          Sign in
          {!isSubmitting && <ArrowRight className="h-3.5 w-3.5" />}
        </Button>
      </form>

      <p className="mt-6 text-[12px] text-ink-3">
        No account yet?{" "}
        <Link to="/register" className="font-medium text-brand-ink hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
