"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StarScore } from "@/components/star-score";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAccountSession } from "@/components/use-account-session";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { googleWriteReviewUrl, normalizeGoogleMapsUrl } from "@/lib/google-maps";

type ReviewImage = { id: string; url?: string };

type ReviewCard = {
  id: string;
  author: string;
  stars: number;
  comment: string | null;
  createdAt: string;
  likeCount: number;
  liked: boolean;
  own: boolean;
  images: { id: string; url: string }[];
};

type ReviewPayload = {
  average: number;
  count: number;
  mine: { stars: number; comment: string | null; images: ReviewImage[] } | null;
  reviews: ReviewCard[];
};

export function BusinessRating({
  slug,
  average,
  count,
  googleMapsUrl,
}: {
  slug: string;
  average: number;
  count: number;
  googleMapsUrl: string | null;
}) {
  const session = useAccountSession();
  const [data, setData] = useState<ReviewPayload | null>(null);
  const [choice, setChoice] = useState(0);
  const [comment, setComment] = useState("");
  const [kept, setKept] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const filled = useRef(false);
  const summary = data ?? { average, count };
  const mapsUrl = normalizeGoogleMapsUrl(googleMapsUrl);

  useEffect(() => {
    let active = true;
    void apiFetch<ReviewPayload>(`/api/tenants/${slug}/reviews`)
      .then((next) => {
        if (!active) return;
        setData(next);
        if (session?.role === "CLIENT" && !filled.current) {
          filled.current = true;
          setChoice(next.mine?.stars ?? 0);
          setComment(next.mine?.comment ?? "");
          setKept(next.mine?.images.map((image) => image.id) ?? []);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [slug, session?.role]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [files]);

  async function publish() {
    if (choice < 1) {
      setError("Elige de 1 a 5 estrellas");
      return;
    }
    if (kept.length + files.length > 3) {
      setError("Como máximo 3 fotos");
      return;
    }
    setPending(true);
    setError(null);
    setSaved(false);
    const body = new FormData();
    body.set("stars", String(choice));
    body.set("comment", comment);
    for (const id of kept) body.append("keep", id);
    for (const file of files) body.append("images", file);
    try {
      const next = await apiFetch<ReviewPayload>(`/api/tenants/${slug}/reviews`, { method: "POST", body });
      setData(next);
      setKept(next.mine?.images.map((image) => image.id) ?? []);
      setFiles([]);
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo guardar la valoración");
    } finally {
      setPending(false);
    }
  }

  async function like(reviewId: string) {
    try {
      const next = await apiFetch<{ likeCount: number; liked: boolean }>(`/api/tenants/${slug}/reviews/${reviewId}/like`, { method: "POST" });
      setData((current) =>
        current
          ? {
              ...current,
              reviews: current.reviews.map((review) =>
                review.id === reviewId ? { ...review, likeCount: next.likeCount, liked: next.liked } : review,
              ),
            }
          : current,
      );
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo registrar el me gusta");
    }
  }

  const mineImages = (data?.mine?.images ?? []).filter((image) => kept.includes(image.id));

  return (
    <section id="valoraciones" className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 pb-12">
      <div>
        <h2 className="text-sm font-medium tracking-wide uppercase text-muted-foreground">Valoraciones</h2>
        <div className="mt-2">
          <StarScore average={summary.average} count={summary.count} />
        </div>
        {mapsUrl ? (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button nativeButton={false} variant="outline" className="w-full sm:w-auto" render={<a href={mapsUrl} target="_blank" rel="noreferrer" />}>
              Ver en Google
            </Button>
            <Button nativeButton={false} className="w-full sm:w-auto" render={<a href={googleWriteReviewUrl(mapsUrl)} target="_blank" rel="noreferrer" />}>
              Valorar en Google
            </Button>
          </div>
        ) : null}
      </div>
      {session === undefined ? null : session?.role === "CLIENT" ? (
        <form
          className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            void publish();
          }}
        >
          <p className="text-sm font-medium">{data?.mine ? "Tu valoración" : "Escribe una valoración"}</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Estrellas">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                className={`inline-flex size-11 items-center justify-center rounded-lg text-xl ${choice >= star ? "text-amber-500" : "text-muted-foreground/40"}`}
                aria-pressed={choice === star}
                aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
                onClick={() => {
                  setChoice(star);
                  setSaved(false);
                }}
              >
                ★
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm" htmlFor="review-comment">
            Comentario
            <Textarea
              id="review-comment"
              value={comment}
              maxLength={800}
              placeholder="Cuenta cómo fue tu visita"
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm" htmlFor="review-photos">
            Fotos
            <input
              id="review-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:text-sm"
              onChange={(event) => {
                const picked = [...(event.target.files ?? [])];
                const room = Math.max(0, 3 - kept.length);
                if (picked.length > room) setError("Como máximo 3 fotos");
                else setError(null);
                setFiles(picked.slice(0, room));
                setSaved(false);
              }}
            />
            <span className="text-xs text-muted-foreground">Hasta 3 fotos. Se guardan comprimidas.</span>
          </label>
          {mineImages.length > 0 || previews.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {mineImages.map((image) => (
                <li key={image.id} className="relative">
                  <img src={`/api/review-images/${image.id}`} alt="" className="size-20 rounded-lg object-cover" />
                  <button
                    type="button"
                    className="absolute top-1 right-1 rounded-md bg-card/90 px-1.5 text-xs"
                    onClick={() => setKept((current) => current.filter((id) => id !== image.id))}
                  >
                    Quitar
                  </button>
                </li>
              ))}
              {previews.map((url) => (
                <li key={url}>
                  <img src={url} alt="" className="size-20 rounded-lg object-cover" />
                </li>
              ))}
            </ul>
          ) : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {saved ? <p className="text-sm text-muted-foreground">Valoración guardada.</p> : null}
          <Button type="submit" className="w-full sm:w-fit" disabled={pending}>
            {pending ? "Guardando…" : data?.mine ? "Actualizar valoración" : "Publicar valoración"}
          </Button>
        </form>
      ) : session ? (
        <p className="text-sm text-muted-foreground">Entra con una cuenta de cliente para valorar.</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          <Link href={`/login?next=/${slug}`} className="font-medium text-foreground underline-offset-4 hover:underline">Entra</Link>
          {" para escribir una valoración."}
        </p>
      )}
      {data && data.reviews.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay valoraciones.</p> : null}
      <ul className="flex flex-col gap-3">
        {(data?.reviews ?? []).map((review) => (
          <li key={review.id} className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">{review.author}</p>
              <p className="text-xs text-muted-foreground">
                {new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" }).format(new Date(review.createdAt))}
              </p>
            </div>
            <p className="mt-1 text-amber-500" aria-label={`${review.stars} de 5 estrellas`}>
              {"★★★★★".slice(0, review.stars)}
              <span className="text-muted-foreground/35">{"★★★★★".slice(review.stars)}</span>
            </p>
            {review.comment ? <p className="mt-2 text-sm leading-6 whitespace-pre-wrap">{review.comment}</p> : null}
            {review.images.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {review.images.map((image) => (
                  <li key={image.id}>
                    <img src={image.url} alt={`Foto de la valoración de ${review.author}`} className="h-28 w-28 rounded-lg object-cover sm:h-36 sm:w-36" />
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-3">
              {review.own ? (
                <p className="text-sm text-muted-foreground">{likeLabel(review.likeCount)}</p>
              ) : session?.role === "CLIENT" ? (
                <Button type="button" variant={review.liked ? "default" : "outline"} className="min-h-11" onClick={() => void like(review.id)}>
                  {review.liked ? "Te gusta" : "Me gusta"} ({review.likeCount})
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {session ? likeLabel(review.likeCount) : (
                    <Link href={`/login?next=/${slug}`} className="underline-offset-4 hover:underline">
                      {likeLabel(review.likeCount)}
                    </Link>
                  )}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function likeLabel(count: number): string {
  return count === 1 ? "1 me gusta" : `${count} me gusta`;
}
