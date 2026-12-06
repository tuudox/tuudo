import { useEffect, useRef, useState } from "react";
import { supabase } from "../../lib/supabase";
import type { Database } from "../../lib/database.types";
export type Task = Pick<
  Database["public"]["Tables"]["tasks"]["Row"],
  "id" | "title" | "done"
> & { version?: number };
function demoTasks(): Task[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("tuudo.demo.tasks.v1") || "null",
    );
    if (
      Array.isArray(value) &&
      value.every(
        (t) =>
          t &&
          typeof t.id === "string" &&
          typeof t.title === "string" &&
          typeof t.done === "boolean",
      )
    )
      return value;
  } catch {
    /* Demo can still run without browser storage. */
  }
  return [
    { id: "1", title: "Reservar um tempo para ler", done: false },
    { id: "2", title: "Revisar os gastos da semana", done: false },
    { id: "3", title: "Organizar meu espaço", done: true },
  ];
}
export function useTasks(userId: string | undefined) {
  const [tasks, setTasks] = useState<Task[]>(() => (userId ? [] : demoTasks()));
  const [loading, setLoading] = useState(Boolean(userId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(userId&&!supabase?"A conexão com sua conta não está disponível.":"");
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);
  const locked = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (!userId) return;
    if (!supabase) return;
    const abort = new AbortController();
    let timedOut=false;
    const timeout=window.setTimeout(()=>{timedOut=true;abort.abort();},8000);
    void Promise.resolve(supabase.from("tasks").select("id,title,done,version").eq("user_id",userId).order("created_at").abortSignal(abort.signal))
      .then(({data,error})=>{
        if(abort.signal.aborted){if(timedOut)setError("A conexão demorou para responder. Tente carregar suas tarefas novamente.");return;}
        if(error)setError("Não foi possível carregar suas tarefas. Confira a conexão e tente novamente.");
        else{setTasks(data);setError("");}
      })
      .catch(()=>{if(timedOut)setError("A conexão demorou para responder. Tente carregar suas tarefas novamente.");else if(!abort.signal.aborted)setError("Não foi possível carregar suas tarefas. Confira a conexão e tente novamente.");})
      .finally(()=>{window.clearTimeout(timeout);if(!abort.signal.aborted||timedOut)setLoading(false);});
    return () => {window.clearTimeout(timeout);abort.abort();};
  }, [userId, revision]);
  async function change(operation: () => Promise<Task[]>) {
    if (locked.current || loading || error) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const next = await operation();
      if (!active.current) return false;
      setTasks(next);
      if (!userId) {
        try {
          localStorage.setItem("tuudo.demo.tasks.v1", JSON.stringify(next));
        } catch {
          setStatus(
            "Alterações mantidas apenas nesta sessão. Armazenamento local indisponível.",
          );
          return true;
        }
      }
      setStatus(userId ? "Salvo na sua conta." : "Salvo neste dispositivo.");
      return true;
    } catch {
      if (active.current)
        setError(
          "Não foi possível salvar. Sua alteração não foi confirmada. Recarregue as tarefas e tente novamente.",
        );
      return false;
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  }
  async function add(title: string) {
    const clean = title.trim();
    if (!clean || [...clean].length > 160) return false;
    return change(async () => {
      const task = { id: crypto.randomUUID(), title: clean, done: false };
      if (!userId) return [...tasks, task];
      if (!supabase) throw new Error("Not configured");
      const { data, error } = await supabase
        .from("tasks")
        .insert({ ...task, user_id: userId }).abortSignal(AbortSignal.timeout(8000))
        .select("id,title,done,version")
        .single();
      if (error) throw error;
      return [...tasks, data];
    });
  }
  async function toggle(task: Task) {
    return change(async () => {
      if (!userId)
        return tasks.map((t) =>
          t.id === task.id ? { ...t, done: !t.done } : t,
        );
      if (!supabase) throw new Error("Not configured");
      const { data, error } = await supabase
        .from("tasks")
        .update({ done: !task.done })
        .eq("id", task.id)
        .eq("user_id", userId)
        .eq("version", task.version ?? 0)
        .abortSignal(AbortSignal.timeout(8000))
        .select("id,title,done,version")
        .single();
      if (error) throw error;
      return tasks.map((t) => (t.id === task.id ? data : t));
    });
  }
  async function edit(task: Task, title: string) {
    const clean = title.trim();
    if (!clean || [...clean].length > 160) return false;
    return change(async () => {
      if (!userId) return tasks.map(item => item.id === task.id ? { ...item, title: clean } : item);
      if (!supabase) throw new Error("Not configured");
      const { data, error } = await supabase.from("tasks").update({ title: clean })
        .eq("id", task.id).eq("user_id", userId).eq("version", task.version ?? 0)
        .abortSignal(AbortSignal.timeout(8000)).select("id,title,done,version").single();
      if (error) throw error;
      return tasks.map(item => item.id === task.id ? data : item);
    });
  }
  async function remove(task: Task) {
    return change(async () => {
      if (!userId) return tasks.filter(item => item.id !== task.id);
      if (!supabase) throw new Error("Not configured");
      const { error } = await supabase.from("tasks").delete().eq("id", task.id)
        .eq("user_id", userId).eq("version", task.version ?? 0)
        .abortSignal(AbortSignal.timeout(8000)).select("id").single();
      if (error) throw error;
      return tasks.filter(item => item.id !== task.id);
    });
  }
  return {
    tasks,
    loading,
    busy,
    error,
    status,
    add,
    toggle,
    edit,
    remove,
    retry: () => {
      if(!supabase){setError("A conexão com sua conta não está disponível.");setLoading(false);return;}
      setError("");
      setLoading(Boolean(userId));
      setRevision((n) => n + 1);
    },
  };
}
