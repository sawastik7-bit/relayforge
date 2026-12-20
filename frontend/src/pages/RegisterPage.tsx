import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { PostRegisterSignInError, useAuth } from "@/context/AuthContext";
import { toErrorMessage } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";

// Mirrors the backend register schema (zod): name 3–100, email, password ≥ 8.
const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Name must be at least 3 characters")
      .max(100, "Name must be at most 100 characters"),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      toast.success("Account created");
      navigate("/", { replace: true });
    } catch (error) {
      if (error instanceof PostRegisterSignInError) {
        toast.error("Account created — please sign in.");
        navigate("/login", { replace: true });
        return;
      }
      setServerError(toErrorMessage(error));
    }
  };

  return (
    <div className="animate-fade-up">
      <div className="mb-7 lg:hidden">
        <p className="text-[13px] font-semibold tracking-[-0.015em] text-ink">RelayForge</p>
      </div>

      <h1 className="text-[21px] font-semibold tracking-[-0.025em] text-ink">Create account</h1>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3">
        One account holds every project, endpoint and API key you create.
      </p>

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
        <Field label="Name" htmlFor="register-name" error={errors.name?.message} required>
          <Input
            id="register-name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </Field>

        <Field label="Email" htmlFor="register-email" error={errors.email?.message} required>
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            invalid={Boolean(errors.email)}
            {...register("email")}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="register-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          required
        >
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            invalid={Boolean(errors.password)}
            {...register("password")}
          />
        </Field>

        <Field
          label="Confirm password"
          htmlFor="register-confirm"
          error={errors.confirmPassword?.message}
          required
        >
          <Input
            id="register-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            invalid={Boolean(errors.confirmPassword)}
            {...register("confirmPassword")}
          />
        </Field>

        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
          Create account
          {!isSubmitting && <ArrowRight className="h-3.5 w-3.5" />}
        </Button>
      </form>

      <p className="mt-6 text-[12px] text-ink-3">
        Already registered?{" "}
        <Link to="/login" className="font-medium text-brand-ink hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
