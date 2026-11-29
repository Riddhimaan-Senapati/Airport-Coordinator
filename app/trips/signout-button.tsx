import { signOut } from "../auth/actions";

export function SignoutButton() {
  return (
    <form action={signOut}>
      <button className="button-secondary" type="submit">
        Sign out
      </button>
    </form>
  );
}
