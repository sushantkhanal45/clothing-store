import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/motion/scroll-reveal";
import { ProductArt } from "@/features/catalog/components/garment-art";
import { resizable } from "@/features/catalog/components/product-media";
import type { CategoryTile, CategoryTilesSection } from "../../models/homepage.model";
import { SectionHeader } from "../section-header";

/** Shop by category. `tiles` are the section's tiles as the shop has them now (see assignCategoryTiles). */
export function CategoryTiles({ section, tiles }: { section: CategoryTilesSection; tiles: CategoryTile[] }) {
  if (tiles.length === 0) return null;
  return (
    <section aria-labelledby={`${section.id}-title`} className="container-page section-y">
      <SectionHeader id={`${section.id}-title`} heading={section.heading} viewAll={section.viewAll} />
      <Reveal as="ul" variant="stagger" className="scroll-row -mx-4 scroll-px-4 gap-3 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:gap-5 lg:overflow-visible lg:px-0">
        {tiles.map((tile) => (
          <li key={tile.href} className="w-[38%] shrink-0 sm:w-[26%] lg:w-auto">
            <Link href={tile.href} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden bg-surface">
                {tile.image ? (
                  <Image
                    src={tile.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 15vw, (min-width: 640px) 26vw, 38vw"
                    unoptimized={!resizable(tile.image)}
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                ) : (
                  tile.art && <ProductArt {...tile.art} className="transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
                )}
              </div>
              <p className="mt-2.5 flex items-center justify-between gap-2 text-[0.8125rem] font-semibold sm:text-sm">
                {tile.label}
                <ArrowRight aria-hidden="true" className="size-3.5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </p>
            </Link>
          </li>
        ))}
      </Reveal>
    </section>
  );
}
