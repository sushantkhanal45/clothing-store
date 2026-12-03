import type { Metadata } from "next";
import { policySections, sizeChart, type PolicySection } from "@/config/pages.config";
import { freeDeliveryText, paymentPolicyText } from "@/features/store/lib/delivery-text";
import type { Store } from "@/features/store/models/store.model";
import { getStore } from "@/features/store/services/store.service";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = { title: "Delivery, returns and policies", alternates: { canonical: ROUTES.policies } };

/** The Delivery and Payment sections say what the store has set in the admin (Settings › Delivery & payment). */
function withStoreSettings(sections: PolicySection[], { delivery, paymentMethods }: Store): PolicySection[] {
  return sections.map((section) => {
    if (section.id === "payment") return { ...section, paragraphs: [paymentPolicyText(paymentMethods)] };
    if (section.id === "delivery" && freeDeliveryText(delivery) === null) {
      return { ...section, paragraphs: section.paragraphs.filter((paragraph) => !paragraph.includes("delivery is free")) };
    }
    return section;
  });
}

export default async function PoliciesPage() {
  const sections = withStoreSettings(policySections, await getStore());
  return (
    <div className="container-page pt-8 pb-16 lg:pt-14 lg:pb-24">
      <p className="eyebrow text-editorial">Help</p>
      <h1 className="heading-display mt-3 text-display-lg">Policies</h1>

      <div className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-16">
        <nav aria-label="On this page" className="lg:col-span-3">
          <ul className="scroll-row -mx-4 gap-2 px-4 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:mx-0 lg:grid lg:gap-1 lg:overflow-visible lg:px-0">
            {sections.map((section) => (
              <li key={section.id} className="shrink-0">
                <a
                  href={`#${section.id}`}
                  className="inline-flex h-9 items-center rounded-full bg-surface px-4 text-sm font-semibold whitespace-nowrap hover:bg-surface-strong lg:h-auto lg:rounded-none lg:bg-transparent lg:px-0 lg:py-1.5 lg:font-medium lg:text-muted-foreground lg:hover:bg-transparent lg:hover:text-foreground"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="grid gap-12 lg:col-span-8">
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-[calc(var(--header-offset)+1.5rem)]">
              <h2 id={`${section.id}-title`} className="heading-display text-display-sm">
                {section.title}
              </h2>
              <div className="mt-4 grid gap-3 text-[0.9375rem] leading-relaxed text-muted-foreground">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              {section.id === "sizing" && (
                <div className="mt-6 overflow-x-auto">
                  <table className="w-full min-w-[28rem] border-collapse text-sm tabular">
                    <thead>
                      <tr className="bg-surface text-left">
                        {sizeChart.columns.map((column) => (
                          <th key={column} scope="col" className="px-4 py-3 font-semibold">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sizeChart.rows.map(([size, ...measurements]) => (
                        <tr key={size} className="border-b border-border">
                          <th scope="row" className="px-4 py-3 text-left font-semibold">
                            {size}
                          </th>
                          {measurements.map((value, index) => (
                            <td key={index} className="px-4 py-3 text-muted-foreground">
                              {value}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
