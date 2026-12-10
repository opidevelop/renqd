import { NativePokemonDailyGame } from "@/components/pokemon/native-daily-games";
import "../../pokemon.css";
export const dynamic = "force-dynamic";
function romeDate() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return value.year + "-" + value.month + "-" + value.day;
}
export default function ConnectionsPage() {
  return <NativePokemonDailyGame mode="CONNECTIONS" challengeDate={romeDate()} />;
}
