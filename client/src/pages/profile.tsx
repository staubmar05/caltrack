import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, User, Flame, Activity } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n";

import { Target } from "lucide-react";

const profileFormSchema = z.object({
  age: z.coerce.number().min(10).max(120),
  weight: z.coerce.number().min(20).max(500),
  height: z.coerce.number().min(50).max(300),
  gender: z.enum(["male", "female"]),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  calorieTarget: z.coerce.number().min(500).max(10000).nullable().optional(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function ProfilePage() {
  const { toast } = useToast();
  const { t } = useI18n();

  const { data: profile, isLoading } = useQuery<any>({
    queryKey: ["/api/profile"],
  });

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    values: profile ? {
      age: profile.age,
      weight: profile.weight,
      height: profile.height,
      gender: profile.gender,
      activityLevel: profile.activityLevel,
      calorieTarget: profile.calorieTarget || undefined,
    } : {
      age: 30,
      weight: 75,
      height: 175,
      gender: "male" as const,
      activityLevel: "moderate" as const,
      calorieTarget: undefined,
    },
  });

  const saveMutation = useMutation({
    mutationFn: (data: ProfileFormValues) => apiRequest("POST", "/api/profile", data),
    onSuccess: () => {
      toast({ title: t.profile_saved });
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
    },
    onError: (err: any) => {
      toast({ title: t.error, description: err.message, variant: "destructive" });
    },
  });

  const onSubmit = (data: ProfileFormValues) => {
    // Send null if calorieTarget is empty/undefined so it clears the value
    const payload = {
      ...data,
      calorieTarget: data.calorieTarget || null,
    };
    saveMutation.mutate(payload as any);
  };

  const activityLabels: Record<string, string> = {
    sedentary: t.sedentary,
    light: t.light,
    moderate: t.moderate,
    active: t.active,
    very_active: t.very_active,
  };

  if (isLoading) {
    return (
      <div className="p-4 md:p-8 max-w-2xl mx-auto flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold tracking-tight">{t.profile_bmr}</h1>

      {/* BMR / TDEE Display */}
      {profile && (
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Flame size={18} className="text-red-500" />
                <span className="text-xs text-muted-foreground">{t.basal_metabolic_rate}</span>
              </div>
              <p className="text-xl font-semibold tabular-nums" data-testid="profile-bmr">
                {Math.round(profile.bmr)}
                <span className="text-xs font-normal text-muted-foreground ml-1">{t.kcal_day}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t.mifflin_equation}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Activity size={18} className="text-primary" />
                <span className="text-xs text-muted-foreground">{t.total_daily_energy}</span>
              </div>
              <p className="text-xl font-semibold tabular-nums" data-testid="profile-tdee">
                {Math.round(profile.tdee)}
                <span className="text-xs font-normal text-muted-foreground ml-1">{t.kcal_day}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t.bmr_x_activity}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Profile Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <User size={18} />
            {t.personal_data}
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="age"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.age}</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} data-testid="profile-age" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.gender}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="profile-gender">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="male">{t.male}</SelectItem>
                          <SelectItem value="female">{t.female}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="weight"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.weight_kg}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.1" {...field} data-testid="profile-weight" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="height"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.height_cm}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.1" {...field} data-testid="profile-height" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="activityLevel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.activity_level}</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger data-testid="profile-activity">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(activityLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Calorie Target */}
              <div className="border-t border-border pt-4">
                <FormField
                  control={form.control}
                  name="calorieTarget"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Target size={16} className="text-primary" />
                        {t.calorie_target} (kcal)
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder={t.calorie_target_placeholder}
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                          data-testid="profile-calorie-target"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">{t.calorie_target_hint}</p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={saveMutation.isPending}
                data-testid="save-profile-btn"
              >
                {saveMutation.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
                {t.save_profile}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-medium mb-2">{t.about_bmr}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t.bmr_info}
          </p>
          <div className="mt-3 p-3 rounded-md bg-muted/50 text-xs text-muted-foreground font-mono">
            <p>{t.bmr_formula_male}</p>
            <p>{t.bmr_formula_female}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
