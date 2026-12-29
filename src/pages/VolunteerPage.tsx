import { useState, FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Trophy,
  Palette,
  Laptop,
  CalendarDays,
  HandHeart,
  ArrowDownRight,
  CheckCircle2,
} from "lucide-react";
import Navigation from "@/components/layout/Navigation";
import Footer from "@/components/layout/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import photo from "@/assets/hero-3.jpg";
import { Button } from "@/components/ui/button";

const options = [
  [
    "Tutoring",
    "Help a small group practise reading or work through a maths problem.",
    BookOpen,
  ],
  ["Sports", "Organise team games or help staff run a sports day.", Trophy],
  [
    "Creative workshops",
    "Plan a drawing, craft or storytelling session.",
    Palette,
  ],
  ["Digital skills", "Teach typing, presentations or basic coding.", Laptop],
  ["Events", "Help set up a celebration or coordinate supplies.", CalendarDays],
  [
    "Fundraising",
    "Organise a book drive or support an approved campaign.",
    HandHeart,
  ],
] as const;
const field =
  "mt-2 block w-full rounded-lg border bg-background p-3 text-base font-normal";
export default function VolunteerPage() {
  const { isAdmin } = useAuth();
  const [activity, choose] = useState<string>("Tutoring");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  function focusForm() {
    requestAnimationFrame(() => document.getElementById("apply")?.focus());
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (step === 1) {
      setStep(2);
      focusForm();
      return;
    }
    const f = new FormData(e.currentTarget);
    const read = (k: string) => String(f.get(k) ?? "").trim();
    const phone = read("phone").replace(/[ ()-]/g, "");
    if (
      !/^\+?\d{7,15}$/.test(phone) ||
      read("full_name").length < 2 ||
      !read("city") ||
      !/^\S+@[^@\s]+\.\S+$/.test(read("email"))
    ) {
      setStep(1);
      fail("Check your name, city, email and phone number (7–15 digits).");
      focusForm();
      return;
    }
    if (!read("availability")) {
      fail("Please enter your availability.");
      return;
    }
    setBusy(true);
    fail("");
    try {
      const { error } = await supabase.from("volunteers").insert({
        full_name: read("full_name"),
        email: read("email"),
        phone,
        city: read("city"),
        category: read("category"),
        activity,
        availability: read("availability"),
        experience: read("experience"),
        consent: f.has("consent"),
      });
      if (error) throw error;
      setStep(3);
      focusForm();
    } catch {
      fail(
        "We couldn't confirm receipt. Check your connection or contact the Aghosh team before resubmitting.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Navigation />
      <main>
        <section
          className="bg-black text-white bg-cover bg-center pt-36 pb-16 md:pt-48 md:pb-24"
          style={{
            backgroundImage:
              "linear-gradient(90deg,rgba(0,0,0,.84),rgba(0,0,0,.35)),url(" +
              photo +
              ")",
          }}
        >
          <div className="container-fluid">
            <p className="uppercase tracking-[.25em] text-xs">
              Aghosh Homes / Volunteer
            </p>
            <h1 className="font-display text-6xl md:text-8xl my-6 text-white">
              Share your time
              <br />
              <em>at Aghosh.</em>
            </h1>
            <p className="max-w-lg text-lg mb-8">
              From a weekly reading group to a single sports day, tell us how
              you’d like to help.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <a
                className="rounded-full bg-white px-6 py-3 text-black"
                href="#apply"
              >
                Apply to volunteer ↓
              </a>
              {isAdmin && (
                <Link className="underline" to="/admin/volunteers">
                  Review applications
                </Link>
              )}
            </div>
          </div>
        </section>
        <section className="max-w-6xl mx-auto px-6 py-16">
          <h2 className="text-4xl md:text-5xl font-display">
            How would you like to help?
          </h2>
          <p className="mt-3 mb-7 text-muted-foreground">
            Choose an interest to fill it in on your application. Opportunities
            depend on local needs.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {options.map(([title, body, Icon]) => (
              <a
                key={title}
                href="#apply"
                onClick={() => choose(title)}
                className="rounded-2xl border p-6 hover:border-accent hover:bg-accent/5 transition-colors"
              >
                <div className="flex justify-between text-accent">
                  <Icon />
                  <ArrowDownRight size={19} />
                </div>
                <h3 className="font-display text-3xl mt-5 mb-2">{title}</h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  {body}
                </p>
              </a>
            ))}
          </div>
        </section>
        <section className="bg-secondary px-5 py-16">
          <div
            id="apply"
            tabIndex={-1}
            className="scroll-mt-28 outline-none mx-auto max-w-5xl grid md:grid-cols-[2fr_3fr] gap-10"
          >
            <div>
              <h2 className="font-display text-5xl">Your application</h2>
              <p className="my-5">
                Selected interest · <strong>{activity}</strong>
              </p>
              <p>
                Staff will review your details and contact you if there’s a
                match. Please wait for confirmation before visiting.
              </p>
              <p className="mt-5 text-sm">
                All activities with children require staff verification,
                orientation and supervision. Keep children’s information private
                and do not take or share photographs.
              </p>
            </div>
            {step === 3 ? (
              <div role="status" className="rounded-2xl bg-white p-8">
                <CheckCircle2 className="text-accent" />
                <h3 className="font-display text-4xl my-4">
                  Application received
                </h3>
                Thank you for offering your time. Your application is pending
                review.
              </div>
            ) : (
              <form
                onSubmit={submit}
                className="bg-white rounded-2xl p-6 md:p-9 text-sm font-medium"
              >
                <p className="uppercase tracking-widest text-accent text-xs mb-6">
                  Step {step} of 2 ·{" "}
                  {step === 1 ? "Contact details" : "Availability"}
                </p>
                <fieldset
                  disabled={busy}
                  className={step === 1 ? "grid gap-4" : "hidden"}
                >
                  <label>
                    Full name
                    <input
                      className={field}
                      name="full_name"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={100}
                    />
                  </label>
                  <label>
                    Email address
                    <input
                      className={field}
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                    />
                  </label>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <label>
                      Phone number
                      <input
                        className={field}
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        required
                        maxLength={24}
                      />
                    </label>
                    <label>
                      City
                      <input
                        className={field}
                        name="city"
                        required
                        maxLength={80}
                      />
                    </label>
                  </div>
                  <label>
                    Applying as
                    <select className={field} name="category">
                      {[
                        "Student",
                        "Professional",
                        "Group or institution",
                        "Other",
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </fieldset>
                <fieldset
                  disabled={busy || step !== 2}
                  className={step === 2 ? "grid gap-4" : "hidden"}
                >
                  <label>
                    Preferred activity
                    <select
                      value={activity}
                      className={field}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {options.map(([t]) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Days, times and duration
                    <input
                      className={field}
                      name="availability"
                      placeholder="Saturdays, 10 am to noon for 6 weeks"
                      required
                      maxLength={180}
                    />
                  </label>
                  <label>
                    Skills and experience (optional)
                    <textarea
                      className={field}
                      name="experience"
                      rows={3}
                      maxLength={600}
                    />
                  </label>
                  <label className="flex items-start gap-3">
                    <input
                      className="mt-1"
                      type="checkbox"
                      required
                      name="consent"
                    />
                    I agree to the privacy and supervision rules above and
                    consent to Aghosh storing my application and contacting me
                    about volunteering.
                  </label>
                </fieldset>
                {error && (
                  <p role="alert" className="text-red-700 mt-4">
                    {error}
                  </p>
                )}
                <div className="flex justify-between mt-6">
                  {step === 2 && (
                    <Button
                      variant="outline"
                      disabled={busy}
                      type="button"
                      onClick={() => {
                        setStep(1);
                        fail("");
                        focusForm();
                      }}
                    >
                      Back
                    </Button>
                  )}
                  <Button
                    disabled={busy}
                    className="rounded-full px-6"
                    type="submit"
                  >
                    {step === 1
                      ? "Continue →"
                      : busy
                        ? "Sending…"
                        : "Submit application"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
