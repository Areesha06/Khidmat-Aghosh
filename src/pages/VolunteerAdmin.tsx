import { useCallback, useState, useEffect, FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
type Row = {
  id: string;
  full_name: string;
  city: string;
  phone: string;
  email: string;
  category: string;
  activity: string;
  experience: string;
  availability: string;
  status: string;
  assignment: string;
  supervisor: string;
  start_date: string;
  verified: boolean;
  volunteer_attendance: { service_date: string; hours: number }[];
};
const statuses = ["Pending", "Shortlisted", "Active", "Completed", "Rejected"];
const input = "border rounded-lg p-2 w-full bg-white text-base";
const total = (r: Row) =>
  r.volunteer_attendance.reduce((n, h) => n + Number(h.hours), 0).toFixed(2);
const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Karachi" });
export default function VolunteerAdmin() {
  const { user } = useAuth();
  return <Review key={user?.id} />;
}
function Review() {
  const [rows, setRows] = useState<Row[]>([]);
  const [query, search] = useState("");
  const [filter, select] = useState("");
  const [id, open] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(true);
  const [ready, setReady] = useState(false);
  const r = rows.find((x) => x.id === id);
  const load = useCallback(async () => {
    const permission = await supabase
      .from("volunteer_reviewers")
      .select("user_id")
      .maybeSingle();
    if (permission.error || !permission.data) {
      setRows([]);
      setReady(false);
      throw Error(
        "Reviewer access unavailable. Check the migration and your reviewer account.",
      );
    }
    const result = await supabase
      .from("volunteers")
      .select("*,volunteer_attendance(*)")
      .order("created_at", { ascending: false });
    if (result.error)
      throw Error("Could not load applications. Refresh to retry.");
    setRows(result.data as Row[]);
    setReady(true);
  }, []);
  const run = useCallback(
    async (action?: () => PromiseLike<{ error: unknown }>) => {
      wait(true);
      notify("");
      try {
        if (action) {
          const res = await action();
          if (res.error)
            throw Error(
              "Could not save. Check your access, dates and any existing entry for that day.",
            );
        }
        await load();
        if (action) notify("Saved.");
      } catch (e) {
        notify(e instanceof Error ? e.message : "Please try again.");
      } finally {
        wait(false);
      }
    },
    [load],
  );
  useEffect(() => {
    void run();
  }, [run]);
  const filtered = rows.filter(
    (x) =>
      (!filter || x.status === filter) &&
      [x.full_name, x.email, x.city, x.activity]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function assign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const read = (k: string) => String(f.get(k) ?? "").trim();
    if (!read("assignment") || !read("supervisor"))
      return notify("Enter the activity and supervisor.");
    void run(() =>
      supabase
        .from("volunteers")
        .update({
          status: "Active",
          assignment: read("assignment"),
          supervisor: read("supervisor"),
          verified: f.has("verified"),
          start_date: read("start_date"),
        })
        .eq("id", id)
        .eq("status", "Shortlisted")
        .select("id")
        .single(),
    );
  }
  function status(next: string) {
    void run(() =>
      supabase
        .from("volunteers")
        .update({ status: next })
        .eq("id", id)
        .eq("status", r.status)
        .select("id")
        .single(),
    );
  }
  function record(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(() =>
      supabase.from("volunteer_attendance").insert({
        volunteer_id: id,
        service_date: f.get("date"),
        hours: Number(f.get("hours")),
      }),
    );
  }
  return (
    <main className="max-w-6xl mx-auto px-5 py-10">
      <div className="print:hidden">
        <Link to="/volunteer" className="text-accent">
          ← Volunteer page
        </Link>
        <h1 className="font-display text-5xl my-6">Volunteer management</h1>
        {message && (
          <p role="status" className="bg-secondary p-4 mb-4">
            {message}
          </p>
        )}
        {busy && <p role="status">Loading…</p>}
        {ready && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-7">
              {statuses.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    select(s === filter ? "" : s);
                    open("");
                  }}
                  className={
                    "p-4 border rounded-xl text-left " +
                    (filter === s ? "bg-accent text-white" : "")
                  }
                >
                  {s}
                  <strong className="block text-3xl">
                    {rows.filter((x) => x.status === s).length}
                  </strong>
                </button>
              ))}
            </div>
            {r ? (
              <article className="max-w-2xl break-words">
                <button
                  className="underline"
                  onClick={() => {
                    open("");
                    notify("");
                  }}
                >
                  ← All applications
                </button>
                <h2 className="text-4xl mt-5">{r.full_name}</h2>
                <p className="my-3 text-accent">
                  {r.status} · {r.category} · {r.city}
                </p>
                <p>
                  {r.email} · {r.phone}
                </p>
                <p className="my-3">
                  {r.activity} · {r.availability}
                </p>
                <p>{r.experience}</p>
                <fieldset className="my-6 grid gap-4" disabled={busy}>
                  {r.status === "Pending" && (
                    <Button onClick={() => status("Shortlisted")}>
                      Shortlist
                    </Button>
                  )}
                  {r.status === "Shortlisted" && (
                    <form onSubmit={assign} className="grid gap-4">
                      <label>
                        Assigned activity and schedule
                        <input
                          name="assignment"
                          className={input}
                          defaultValue={r.activity}
                          required
                          maxLength={160}
                        />
                      </label>
                      <label>
                        Supervisor
                        <input
                          name="supervisor"
                          className={input}
                          required
                          maxLength={100}
                        />
                      </label>
                      <label>
                        Start date
                        <input
                          type="date"
                          name="start_date"
                          className={input}
                          required
                        />
                      </label>
                      <label>
                        <input required type="checkbox" name="verified" /> I
                        confirm staff verification and orientation are complete.
                      </label>
                      <Button>Activate volunteer</Button>
                    </form>
                  )}
                  {["Pending", "Shortlisted"].includes(r.status) && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (confirm("Reject this application?"))
                          status("Rejected");
                      }}
                    >
                      Reject application
                    </Button>
                  )}
                  {r.verified && (
                    <>
                      <p>
                        {r.assignment} · Supervised by {r.supervisor} · From{" "}
                        {r.start_date}
                      </p>
                      <h3 className="text-3xl">
                        Attendance · {total(r)} hours
                      </h3>
                      {r.volunteer_attendance.map((h) => (
                        <div
                          className="flex justify-between"
                          key={h.service_date}
                        >
                          {h.service_date} · {h.hours} hours
                          {r.status === "Active" && (
                            <button
                              className="underline"
                              onClick={() => {
                                if (confirm("Remove this day's hours?"))
                                  void run(() =>
                                    supabase
                                      .from("volunteer_attendance")
                                      .delete()
                                      .eq("volunteer_id", id)
                                      .eq("service_date", h.service_date)
                                      .select("service_date")
                                      .single(),
                                  );
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                      {r.status === "Active" && (
                        <>
                          <form
                            className="grid gap-3 sm:grid-cols-3 items-end"
                            onSubmit={record}
                          >
                            <label>
                              Service date
                              <input
                                className={input}
                                type="date"
                                required
                                name="date"
                                min={r.start_date}
                                max={today()}
                              />
                            </label>
                            <label>
                              Hours
                              <input
                                className={input}
                                type="number"
                                required
                                min=".25"
                                step=".25"
                                max="24"
                                name="hours"
                              />
                            </label>
                            <Button>Log hours</Button>
                          </form>
                          <Button
                            variant="outline"
                            disabled={!r.volunteer_attendance.length}
                            onClick={() => {
                              if (
                                confirm("Complete service and lock attendance?")
                              )
                                status("Completed");
                            }}
                          >
                            Complete service
                          </Button>
                        </>
                      )}
                      {r.status === "Completed" && (
                        <Button onClick={() => window.print()}>
                          Print certificate / Save PDF
                        </Button>
                      )}
                    </>
                  )}
                </fieldset>
              </article>
            ) : (
              <>
                <div className="flex gap-3 mb-5">
                  <input
                    className={input}
                    aria-label="Search"
                    placeholder="Search name, email, city or activity"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      select("");
                      search("");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
                {filtered.map((x) => (
                  <button
                    key={x.id}
                    className="grid sm:grid-cols-4 gap-2 text-left w-full border-b py-4 hover:bg-secondary break-words"
                    onClick={() => {
                      open(x.id);
                      notify("");
                    }}
                  >
                    <strong>{x.full_name}</strong>
                    <span>{x.activity}</span>
                    <span>{x.status}</span>
                    <span className="text-accent">View application →</span>
                  </button>
                ))}
                {!filtered.length && <p>No matching applications.</p>}
              </>
            )}
          </>
        )}
      </div>
      {r?.status === "Completed" && (
        <section className="hidden print:block border-4 border-accent p-12 text-center">
          <p>AGHOSH HOMES</p>
          <h1 className="text-5xl my-10">Certificate of volunteer service</h1>
          <p>This certifies that</p>
          <h2 className="text-4xl my-8">{r.full_name}</h2>
          <p>
            completed {total(r)} hours of service in {r.assignment}.
          </p>
          <p className="mt-16">Supervisor · {r.supervisor}</p>
          <p className="mt-12">Authorised signature __________________</p>
        </section>
      )}
    </main>
  );
}
