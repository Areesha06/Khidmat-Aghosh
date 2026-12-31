import { createPortal } from "react-dom";
import { useCallback, useState, useEffect, FormEvent } from "react";
import {
  Card,
  CardContent,
  CardTitle,
  CardHeader,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
function samples(): Row[] {
  return [
    "Ahmed Ali",
    "Fatima Noor",
    "Ayesha Khan",
    "Hassan Raza",
    "Usman Khan",
  ].map((full_name, i) => ({
    id: String(i + 1),
    full_name,
    city: "Karachi",
    email: "sample" + i + "@example.org",
    phone: "03000000000",
    category: i === 2 ? "Professional" : "Student",
    activity: [
      "Tutoring",
      "Fundraising",
      "Creative workshops",
      "Sports",
      "Digital skills",
    ][i],
    availability: "Saturday mornings",
    experience: "Community events",
    status: ["Pending", "Pending", "Active", "Completed", "Shortlisted"][i],
    assignment: i === 2 ? "Art class" : "Sports day",
    supervisor: "Sample supervisor",
    verified: i === 2 || i === 3,
    start_date: "2026-01-01",
    volunteer_attendance:
      i === 2 || i === 3 ? [{ service_date: "2026-01-02", hours: 4 }] : [],
  }));
}
export default function VolunteersPanel({ demo }: { demo: boolean }) {
  const { user } = useAuth();
  return <Review key={demo ? "demo" : user?.id} demo={demo} />;
}
function Review({ demo }: { demo: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [query, search] = useState("");
  const [filter, select] = useState("");
  const [id, open] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(true);
  const [ready, setReady] = useState(false);
  const r = rows.find((x) => x.id === id);
  const load = useCallback(async () => {
    if (demo) {
      setRows(samples());
      setReady(true);
      return;
    }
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
  }, [demo]);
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
  function simulate(changes: Partial<Row>) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...changes } : row)),
    );
    notify("Updated in this preview only.");
  }
  function assign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const read = (k: string) => String(f.get(k) ?? "").trim();
    if (!read("assignment") || !read("supervisor"))
      return notify("Enter the activity and supervisor.");
    const assignment = {
      status: "Active",
      assignment: read("assignment"),
      supervisor: read("supervisor"),
      verified: f.has("verified"),
      start_date: read("start_date"),
    };
    if (demo) return simulate(assignment);
    void run(() =>
      supabase
        .from("volunteers")
        .update(assignment)
        .eq("id", id)
        .eq("status", "Shortlisted")
        .select("id")
        .single(),
    );
  }
  function status(next: string) {
    if (demo) return simulate({ status: next });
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
    const entry = {
      volunteer_id: id,
      service_date: String(f.get("date")),
      hours: Number(f.get("hours")),
    };
    if (
      r.volunteer_attendance.some((h) => h.service_date === entry.service_date)
    )
      return notify("Hours already recorded for this date.");
    if (demo)
      return simulate({
        volunteer_attendance: [...r.volunteer_attendance, entry],
      });
    void run(() => supabase.from("volunteer_attendance").insert(entry));
  }
  return (
    <>
      <Card className="admin-section print:hidden">
        <CardHeader>
          <CardTitle className="text-3xl font-display">
            Volunteer applications
          </CardTitle>
          <CardDescription>
            {demo
              ? "Preview only · Sample records reset on refresh. Other admin tabs are disabled."
              : "Select a status to filter applications, or open a record to review it."}
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                    aria-pressed={filter === s}
                    onClick={() => {
                      select(s === filter ? "" : s);
                      notify("");
                      open("");
                    }}
                    className={
                      "p-3 border rounded-xl text-left text-sm hover:border-accent " +
                      (filter === s ? "bg-accent text-white" : "")
                    }
                  >
                    {s}
                    <strong className="block font-display font-normal text-3xl">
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
                    ← Back to applications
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
                          confirm staff verification and orientation are
                          complete.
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
                                  if (!confirm("Remove this day's hours?"))
                                    return;
                                  if (demo)
                                    return simulate({
                                      volunteer_attendance:
                                        r.volunteer_attendance.filter(
                                          (item) =>
                                            item.service_date !==
                                            h.service_date,
                                        ),
                                    });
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
                                  confirm(
                                    "Complete service and lock attendance?",
                                  )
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
                  <div className="flex flex-wrap sm:flex-nowrap gap-3 mb-5">
                    <Input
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
                      <span>
                        <Badge variant="secondary">{x.status}</Badge>
                      </span>
                      <span className="text-accent">View application →</span>
                    </button>
                  ))}
                  {!filtered.length && <p>No matching applications.</p>}
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
      {r?.status === "Completed" &&
        createPortal(
          <section id="aghosh-service-certificate" className="hidden">
            <style>{`
              @media print {
                @page { size: A4 landscape; margin: 0; }
                html, body { margin: 0 !important; padding: 0 !important; height: auto !important; }
                body > :not(#aghosh-service-certificate) { display: none !important; }
                #aghosh-service-certificate {
                  display: flex !important;
                  flex-direction: column;
                  align-items: center;
                  justify-content: space-between;
                  box-sizing: border-box;
                  width: 92vw;
                  height: 88vh;
                  margin: 5vh auto 0;
                  padding: 5vh 6vw;
                  break-inside: avoid;
                  border: 1mm solid #326864;
                  outline: 0.25mm solid #326864;
                  outline-offset: -3mm;
                  text-align: center;
                  color: #162e2c;
                  font: 12pt/1.45 Arial, sans-serif;
                }
                #aghosh-service-certificate h1,
                #aghosh-service-certificate h2 {
                  font-family: "Cormorant Garamond", Georgia, serif;
                  line-height: 1.1;
                  max-width: 100%;
                  overflow-wrap: anywhere;
                }
                #aghosh-service-certificate h1 { font-size: 3.6vw; }
                #aghosh-service-certificate h2 { color: #326864; }
              }
            `}</style>
            <p style={{ letterSpacing: "0.3em" }}>AGHOSH HOMES</p>
            {demo && <p>Sample certificate · Preview only</p>}
            <h1>Certificate of Volunteer Service</h1>
            <p>This certificate is presented to</p>
            <h2 style={{ fontSize: r.full_name.length > 40 ? "2.5vw" : "4vw" }}>
              {r.full_name}
            </h2>
            <p>in appreciation of your volunteer service at Aghosh Homes.</p>
          </section>,
          document.body,
        )}
    </>
  );
}
