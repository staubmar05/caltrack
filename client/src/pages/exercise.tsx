import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Plus, Trash2, Upload, Loader2, Apple, Dumbbell } from "lucide-react";
import { today, displayDate, nextDay, prevDay } from "@/lib/date-utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Exercise } from "@shared/schema";
import { useI18n } from "@/lib/i18n";

export default function ExercisePage() {
  const [selectedDate, setSelectedDate] = useState(today());
  const [addOpen, setAddOpen] = useState(false);
  const { toast } = useToast();
  const { t } = useI18n();

  const { data: exercises = [], isLoading } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises", selectedDate],
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/exercises/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/exercises", selectedDate] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary", selectedDate] });
    },
  });

  const isToday = selectedDate === today();
  const totalBurned = exercises.reduce((sum, e) => sum + e.caloriesBurned, 0);

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">{t.exercise_page}</h1>
        <div className="flex gap-2">
          <AppleHealthImport />
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="add-exercise-btn">
                <Plus size={16} className="mr-1.5" />
                {t.add}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t.add_exercise}</DialogTitle>
              </DialogHeader>
              <AddExerciseForm
                date={selectedDate}
                onSuccess={() => {
                  setAddOpen(false);
                  queryClient.invalidateQueries({ queryKey: ["/api/exercises", selectedDate] });
                  queryClient.invalidateQueries({ queryKey: ["/api/summary", selectedDate] });
                }}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Date Navigator */}
      <div className="flex items-center justify-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setSelectedDate(prevDay(selectedDate))}>
          <ChevronLeft size={20} />
        </Button>
        <div className="text-center">
          <p className="text-sm font-medium">{displayDate(selectedDate)}</p>
          {isToday && <p className="text-xs text-muted-foreground">{t.today}</p>}
        </div>
        <Button variant="ghost" size="icon" onClick={() => setSelectedDate(nextDay(selectedDate))} disabled={isToday}>
          <ChevronRight size={20} />
        </Button>
      </div>

      {/* Total Summary */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Dumbbell size={18} className="text-orange-500" />
              <span className="text-sm font-medium">{t.total_burned_today}</span>
            </div>
            <span className="text-xl font-semibold tabular-nums text-orange-500" data-testid="total-burned">
              {Math.round(totalBurned)} kcal
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Exercise List */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{t.activities}</CardTitle>
        </CardHeader>
        <CardContent className="pb-4">
          {exercises.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Dumbbell size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">{t.no_exercises}</p>
              <p className="text-xs mt-1">{t.no_exercises_hint}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {exercises.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <div className="flex items-center gap-3">
                    {ex.source === "apple_health" && (
                      <div className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                        <Apple size={12} className="text-red-500" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-medium">{ex.type}</p>
                      <div className="flex gap-2 text-xs text-muted-foreground mt-0.5">
                        {ex.duration && <span>{ex.duration} min</span>}
                        <span className="capitalize">{ex.source === "apple_health" ? "Apple Health" : t.manual}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium tabular-nums text-orange-500">
                      -{Math.round(ex.caloriesBurned)} kcal
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => deleteMutation.mutate(ex.id)}
                      data-testid={`delete-exercise-${ex.id}`}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AppleHealthImport() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const { t } = useI18n();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("./api/apple-health/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || t.import_failed);
      }

      toast({
        title: t.apple_health_imported,
        description: t.apple_health_desc(data.imported, data.dates),
      });

      // Refresh all exercise queries
      queryClient.invalidateQueries({ queryKey: ["/api/exercises"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
    } catch (err: any) {
      toast({
        title: t.import_failed,
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xml"
        onChange={handleUpload}
        className="hidden"
        data-testid="apple-health-file-input"
      />
      <Button
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        data-testid="import-apple-health-btn"
      >
        {isUploading ? (
          <Loader2 size={16} className="animate-spin mr-1.5" />
        ) : (
          <Upload size={16} className="mr-1.5" />
        )}
        {t.import_apple_health}
      </Button>
    </>
  );
}

function AddExerciseForm({ date, onSuccess }: { date: string; onSuccess: () => void }) {
  const [type, setType] = useState("");
  const [duration, setDuration] = useState("");
  const [calories, setCalories] = useState("");
  const { toast } = useToast();
  const { t } = useI18n();

  const addMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/exercises", data),
    onSuccess: () => {
      toast({ title: t.exercise_added });
      onSuccess();
    },
    onError: (err: any) => {
      toast({ title: t.error, description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    if (!type || !calories) return;
    addMutation.mutate({
      date,
      type,
      duration: duration ? parseFloat(duration) : null,
      caloriesBurned: parseFloat(calories),
      source: "manual",
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium mb-1.5 block">{t.exercise_type}</label>
        <Input
          placeholder={t.exercise_type_placeholder}
          value={type}
          onChange={(e) => setType(e.target.value)}
          data-testid="exercise-type-input"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium mb-1.5 block">{t.duration_min}</label>
          <Input
            type="number"
            placeholder="30"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            data-testid="exercise-duration-input"
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">{t.calories_burned}</label>
          <Input
            type="number"
            placeholder="300"
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            data-testid="exercise-calories-input"
          />
        </div>
      </div>
      <Button
        onClick={handleSubmit}
        disabled={!type || !calories || addMutation.isPending}
        className="w-full"
        data-testid="add-exercise-submit"
      >
        {addMutation.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
        {t.add_exercise}
      </Button>
    </div>
  );
}
