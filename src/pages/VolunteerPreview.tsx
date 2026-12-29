import AdminSetupPage from "./AdminSetupPage";

export default function VolunteerPreview() {
  return import.meta.env.DEV ? <AdminSetupPage preview /> : null;
}
