import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ChevronLeft, ChevronRight, Flame, UtensilsCrossed, Dumbbell, Activity, Sun, Moon } from "lucide-react";
import { today, displayDate, nextDay, prevDay, formatDate } from "@/lib/date-utils";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";

export default function Dashboard() {
  const [selectedDate, setSelectedDate] = useState(today());
  const { theme, toggle } = useTheme();
  const { t } = useI18n();

  const { data: summary, isLoading } = useQuery<any>({
    queryKey: ["/api/summary", selectedDate],
  });

  const isToday = selectedDate === today();
  const caloriesIn = summary?.caloriesIn || 0;
  const caloriesBurned = summary?.caloriesBurned || 0;
  const bmr = summary?.bmr || 0;
  const tdee = summary?.tdee || 0;
  const netCalories = summary?.netCalories || 0;
  const protein = summary?.protein || 0;
  const carbs = summary?.carbs || 0;
  const fat = summary?.fat || 0;

  // Use custom calorie target if set, otherwise fall back to TDEE
  const customTarget = summary?.calorieTarget;
  const calorieTarget = customTarget || tdee || 2000;
  const progress = Math.min((caloriesIn / calorieTarget) * 100, 100);
  const isOverTarget = caloriesIn > calorieTarget;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">{t.daily_overview}</h1>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          data-testid="theme-toggle"
          className="rounded-full"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
      </div>

      {/* Date Navigator */}
      <div className="flex items-center justify-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSelectedDate(prevDay(selectedDate))}
          data-testid="prev-day"
        >
          <ChevronLeft size={20} />
        </Button>
        <div className="text-center">
          <p className="text-sm font-medium" data-testid="current-date">{displayDate(selectedDate)}</p>
          {isToday && <p className="text-xs text-muted-foreground">{t.today}</p>}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSelectedDate(nextDay(selectedDate))}
          disabled={isToday}
          data-testid="next-day"
        >
          <ChevronRight size={20} />
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4 h-24" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KPICard
              icon={<UtensilsCrossed size={18} className="text-primary" />}
              label={t.calories_in}
              value={caloriesIn}
              unit="kcal"
              testId="calories-in"
            />
            <KPICard
              icon={<Dumbbell size={18} className="text-orange-500" />}
              label={t.exercise_burn}
              value={caloriesBurned}
              unit="kcal"
              testId="calories-burned"
            />
            <KPICard
              icon={<Flame size={18} className="text-red-500" />}
              label={t.bmr_label}
              value={bmr}
              unit="kcal"
              testId="bmr-value"
            />
            <KPICard
              icon={<Activity size={18} className={netCalories > 0 ? "text-orange-500" : "text-primary"} />}
              label={t.net_calories}
              value={netCalories}
              unit="kcal"
              testId="net-calories"
              highlight={netCalories > 0}
            />
          </div>

          {/* Calorie Budget Progress */}
          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{t.calorie_budget}</span>
                <span className="text-muted-foreground tabular-nums">
                  {caloriesIn} / {calorieTarget} kcal
                </span>
              </div>
              <div className="relative">
                <Progress
                  value={progress}
                  className={`h-3 ${isOverTarget ? "[&>div]:bg-orange-500" : ""}`}
                />
                {/* Target marker line */}
                {customTarget && tdee > 0 && customTarget !== tdee && (
                  <div
                    className="absolute top-0 h-full w-0.5 bg-foreground/60 rounded-full"
                    style={{ left: `${Math.min((tdee / Math.max(calorieTarget, tdee) * 100), 100)}%` }}
                    title={`TDEE: ${tdee} kcal`}
                  />
                )}
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span className={isOverTarget ? "text-orange-500 font-medium" : ""}>
                  {isOverTarget
                    ? `+${caloriesIn - calorieTarget} kcal ${t.over_target}`
                    : `${t.remaining}: ${calorieTarget - caloriesIn} kcal`
                  }
                </span>
                <span>
                  {customTarget
                    ? `${t.calorie_target_label}: ${customTarget} · TDEE: ${tdee}`
                    : `TDEE: ${tdee} kcal`
                  }
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Macros */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium">{t.macronutrients}</CardTitle>
            </CardHeader>
            <CardContent className="pb-5">
              <div className="grid grid-cols-3 gap-4">
                <MacroBar label={t.protein} value={protein} color="bg-blue-500" />
                <MacroBar label={t.carbs} value={carbs} color="bg-amber-500" />
                <MacroBar label={t.fat} value={fat} color="bg-rose-500" />
              </div>
            </CardContent>
          </Card>

          {/* Meals Overview */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium">{t.meals}</CardTitle>
            </CardHeader>
            <CardContent className="pb-5 space-y-3">
              {(["breakfast", "lunch", "dinner", "snack"] as const).map((meal) => {
                const items = summary?.meals?.[meal] || [];
                const totalCal = items.reduce((sum: number, i: any) => sum + i.calories, 0);
                const mealLabel = { breakfast: t.breakfast, lunch: t.lunch, dinner: t.dinner, snack: t.snack }[meal];
                return (
                  <div key={meal} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <p className="text-sm font-medium">{mealLabel}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.items_count(items.length)}
                      </p>
                    </div>
                    <span className="text-sm font-medium tabular-nums" data-testid={`meal-${meal}-cal`}>
                      {Math.round(totalCal)} kcal
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Exercises Summary */}
          {summary?.exercises?.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium">{t.exercises}</CardTitle>
              </CardHeader>
              <CardContent className="pb-5 space-y-2">
                {summary.exercises.map((ex: any) => (
                  <div key={ex.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <p className="text-sm font-medium">{ex.type}</p>
                      {ex.duration && <p className="text-xs text-muted-foreground">{ex.duration} min</p>}
                    </div>
                    <span className="text-sm font-medium tabular-nums text-orange-500">
                      -{ex.caloriesBurned} kcal
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function KPICard({ icon, label, value, unit, testId, highlight }: {
  icon: React.ReactNode;
  label: string;
  value: number;
  unit: string;
  testId: string;
  highlight?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          {icon}
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p
          className={`text-xl font-semibold tabular-nums ${highlight ? "text-orange-500" : ""}`}
          data-testid={testId}
        >
          {value.toLocaleString()}
          <span className="text-xs font-normal text-muted-foreground ml-1">{unit}</span>
        </p>
      </CardContent>
    </Card>
  );
}

function MacroBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center space-y-1.5">
      <p className="text-lg font-semibold tabular-nums">{value}g</p>
      <div className={`h-1.5 rounded-full ${color} opacity-70`} style={{ width: "100%" }} />
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
