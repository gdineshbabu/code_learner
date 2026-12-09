"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, RefreshCcw, Repeat, Shuffle } from "lucide-react";
import type { Flashcard, FlashcardKind } from "@/types/content";
import { useLearning } from "@/store/learning";
import { Markdown } from "@/components/content/markdown";
import { Badge, Button } from "@/components/common/ui";
import { cn, shuffle } from "@/lib/utils";

export type ScopedCard = Flashcard & { gid: string; source?: string };

const KIND_LABEL: Record<FlashcardKind, string> = { definition: "Definition", concept: "Concept", interview: "Interview", syntax: "Syntax", mistake: "Common mistake" };

type StatusFilter = "all" | "review" | "unseen";

export function FlashcardDeck({ cards, compact }: { cards: ScopedCard[]; compact?: boolean }) {
  const records = useLearning((s) => s.flashcards);
  const reviewCard = useLearning((s) => s.reviewCard);
  const reduce = useReducedMotion();
  const [order, setOrder] = useState<string[] | null>(null);
  const [kind, setKind] = useState<FlashcardKind | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const kinds = useMemo(() => [...new Set(cards.map((c) => c.kind))], [cards]);

  const deck = useMemo(() => {
    let list = cards.filter((c) => (kind === "all" || c.kind === kind) && (status === "all" || (status === "review" ? records[c.gid]?.status === "review" : !records[c.gid])));
    if (order) {
      const pos = new Map(order.map((id, i) => [id, i]));
      list = [...list].sort((a, b) => (pos.get(a.gid) ?? 0) - (pos.get(b.gid) ?? 0));
    }
    return list;
    // Filters intentionally use the records snapshot; reviewing a card should not reshuffle the deck mid-session.
  }, [cards, kind, status, order]); // eslint-disable-line react-hooks/exhaustive-deps

  const card = deck[Math.min(index, deck.length - 1)];
  const known = cards.filter((c) => records[c.gid]?.status === "known").length;
  const toReview = cards.filter((c) => records[c.gid]?.status === "review").length;

  const go = (delta: number) => {
    setFlipped(false);
    setIndex((i) => (deck.length ? (i + delta + deck.length) % deck.length : 0));
  };
  const mark = (s: "known" | "review") => {
    if (!card) return;
    reviewCard(card.gid, s);
    go(1);
  };

  return (
    <div className={cn("space-y-3", compact && "space-y-2")}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select value={kind} onChange={(e) => { setKind(e.target.value as FlashcardKind | "all"); setIndex(0); setFlipped(false); }} className="h-8 rounded-md border border-line bg-surface px-2 text-fg" aria-label="Card type">
          <option value="all">All types</option>
          {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setIndex(0); setFlipped(false); }} className="h-8 rounded-md border border-line bg-surface px-2 text-fg" aria-label="Card status">
          <option value="all">All cards</option>
          <option value="review">Needs revision</option>
          <option value="unseen">Not yet reviewed</option>
        </select>
        <Button size="sm" variant={order ? "primary" : "secondary"} onClick={() => { setOrder(order ? null : shuffle(cards.map((c) => c.gid))); setIndex(0); setFlipped(false); }} aria-pressed={Boolean(order)}>
          <Shuffle className="size-3.5" />
          {order ? "Shuffled" : "Shuffle"}
        </Button>
        <span className="ml-auto text-muted">
          <span className="text-success">{known} known</span> · <span className="text-warning">{toReview} to revise</span> · {cards.length} total
        </span>
      </div>

      {!card ? (
        <div className="rounded-xl border border-dashed border-line-strong p-8 text-center text-sm text-muted">
          No cards match these filters.{" "}
          <button type="button" className="text-accent underline" onClick={() => { setKind("all"); setStatus("all"); }}>
            Show all
          </button>
        </div>
      ) : (
        <>
          <div className="[perspective:1200px]">
            <motion.div
              role="button"
              tabIndex={0}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("button")) return; // e.g. copy button inside a code block
                setFlipped((f) => !f);
              }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              aria-label={flipped ? "Show question" : "Reveal answer"}
              className={cn("relative block w-full cursor-pointer rounded-xl text-left [transform-style:preserve-3d]", compact ? "min-h-44" : "min-h-56")}
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={reduce ? { duration: 0 } : { duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            >
              <CardFace label="Question" card={card} records={records} />
              <CardFace label="Answer" card={card} records={records} back />
            </motion.div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => go(-1)} aria-label="Previous card">
              <ArrowLeft className="size-4" />
            </Button>
            <span className="text-xs tabular-nums text-muted">
              {Math.min(index, deck.length - 1) + 1} / {deck.length}
            </span>
            <Button size="sm" variant="ghost" onClick={() => go(1)} aria-label="Next card">
              <ArrowRight className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setFlipped((f) => !f)}>
              <RefreshCcw className="size-3.5" />
              Flip
            </Button>
            <div className="ml-auto flex gap-2">
              <Button size="sm" onClick={() => mark("review")} className="border-warning/40 text-warning hover:border-warning">
                <Repeat className="size-3.5" />
                Need revision
              </Button>
              <Button size="sm" variant="success" onClick={() => mark("known")}>
                <Check className="size-3.5" />
                Know it
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function CardFace({ card, back, label, records }: { card: ScopedCard; back?: boolean; label: string; records: Record<string, { status: string }> }) {
  const status = records[card.gid]?.status;
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col rounded-xl border p-5 [backface-visibility:hidden]",
        back ? "border-accent/30 bg-accent-soft/60 [transform:rotateY(180deg)]" : "border-line bg-surface",
      )}
    >
      <div className="mb-3 flex items-center gap-2 text-[11px] text-muted">
        <span className="font-semibold uppercase tracking-wide">{label}</span>
        <Badge>{KIND_LABEL[card.kind]}</Badge>
        {status && <Badge tone={status === "known" ? "success" : "warning"}>{status === "known" ? "Known" : "Revise"}</Badge>}
        {card.source && <span className="ml-auto truncate">{card.source}</span>}
      </div>
      <div className="flex flex-1 items-center overflow-auto">
        <Markdown source={back ? card.back : card.front} className={cn("w-full", !back && "text-[1.02rem] [&_p]:text-fg")} />
      </div>
      {!back && <p className="mt-3 text-[11px] text-muted">Click or press Enter to flip</p>}
    </div>
  );
}
