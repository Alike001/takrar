import { connection } from "next/server";
import { qf } from "@/lib/qf";
import type { SurahPayload } from "@/lib/types";
import { langOf } from "@/lib/languages";
import { DEFAULT_RECITER, UNRELIABLE_RECITERS } from "@/lib/reciters";

type QfWord = { position: number; char_type_name: string; text_uthmani: string; transliteration?: { text: string | null } };
type QfVerses = {
  verses: {
    verse_key: string;
    verse_number: number;
    page_number: number;
    juz_number: number;
    words: QfWord[];
    translations?: { text: string }[];
  }[];
  pagination: { total_pages: number };
};
type QfChapterAudio = {
  audio_file: {
    audio_url: string;
    timestamps?: { verse_key: string; timestamp_from: number; timestamp_to: number; segments?: number[][] | null }[];
  };
};

const clean = (t: string) =>
  t.replace(/<sup[^>]*>.*?<\/sup>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// A whole surah for reading along: every ayah's words, its meaning, and where
// each word falls in the reciter's audio for the surah.
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const chapter = Number(url.searchParams.get("ch"));
  const asked = Number(url.searchParams.get("reciter") ?? DEFAULT_RECITER);
  const reciter = UNRELIABLE_RECITERS.has(asked) || !Number.isInteger(asked) ? DEFAULT_RECITER : asked;
  const lang = langOf(url.searchParams.get("lang") ?? "en");
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114) {
    return Response.json({ error: "Use ?ch=18" }, { status: 400 });
  }

  try {
    const page = (n: number) =>
      qf<QfVerses>(
        `/verses/by_chapter/${chapter}?words=true&word_fields=text_uthmani&translations=${lang.translation}&per_page=50&page=${n}`,
      );
    const audioFor = (id: number) => qf<QfChapterAudio>(`/chapter_recitations/${id}/${chapter}?segments=true`);
    const [first, audio] = await Promise.all([
      page(1),
      audioFor(reciter)
        .then((a) => ({ ...a, reciterUsed: reciter }))
        .catch(() => audioFor(DEFAULT_RECITER).then((a) => ({ ...a, reciterUsed: DEFAULT_RECITER }))),
    ]);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.pagination.total_pages - 1) }, (_, i) => page(i + 2)),
    );
    const verses = [first, ...rest].flatMap((p) => p.verses);
    const times = new Map((audio.audio_file.timestamps ?? []).map((t) => [t.verse_key, t]));

    const payload: SurahPayload = {
      chapter,
      audioUrl: audio.audio_file.audio_url,
      reciterUsed: audio.reciterUsed,
      verses: verses.map((v) => {
        const t = times.get(v.verse_key);
        return {
          key: v.verse_key,
          number: v.verse_number,
          page: v.page_number,
          juz: v.juz_number,
          words: v.words
            .filter((w) => w.char_type_name === "word")
            .map((w) => ({ position: w.position, text: w.text_uthmani, sound: w.transliteration?.text ?? "" })),
          translation: clean(v.translations?.[0]?.text ?? ""),
          from: t?.timestamp_from ?? 0,
          to: t?.timestamp_to ?? 0,
          segments: (t?.segments ?? []).filter((s): s is [number, number, number] => s.length === 3),
        };
      }),
    };
    return Response.json(payload);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load this surah. Try again." }, { status: 502 });
  }
}
