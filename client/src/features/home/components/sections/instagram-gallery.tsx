import Image from "next/image";
import { InstagramIcon } from "@/components/icons/brand-icons";
import { ProductArt } from "@/features/catalog/components/garment-art";
import type { InstagramSection } from "../../models/homepage.model";

export function InstagramGallery({ section }: { section: InstagramSection }) {
  const profile = `https://instagram.com/${section.handle}`;
  return (
    <section aria-labelledby={`${section.id}-title`} className="container-page section-y">
      <div className="mb-5 flex items-end justify-between gap-4 lg:mb-7">
        <div>
          <h2 id={`${section.id}-title`} className="heading-display text-display-sm">
            {section.heading}
          </h2>
        </div>
        <a
          href={profile}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 pb-1 text-[0.8125rem] font-semibold underline decoration-border-strong underline-offset-[6px] hover:decoration-foreground"
        >
          <InstagramIcon className="size-4" />@{section.handle}
        </a>
      </div>
      <ul className="grid grid-cols-3 gap-1 sm:gap-2 lg:grid-cols-6">
        {section.posts.map((post, index) => (
          <li key={index}>
            <a href={post.href} target="_blank" rel="noopener noreferrer" className="group relative block aspect-square overflow-hidden bg-surface">
              <span className="sr-only">{post.alt} (opens Instagram)</span>
              {post.image ? (
                <Image
                  src={post.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 16vw, 33vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
              ) : (
                post.art && <ProductArt {...post.art} className="transition-transform duration-700 group-hover:scale-105" />
              )}
              <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100">
                <InstagramIcon className="size-6" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
