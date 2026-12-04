
"use client";

import type { HomepageConfiguration } from "@clothing-store/shared";

import { Button } from "@/components/ui/button";
import { Card, Toggle } from "@/components/admin/ui";

type HeroSection = Extract<
  HomepageConfiguration["sections"][number],
  { type: "hero" }
>;

type HeroSlide = HeroSection["slides"][number];

type Props = {
  hero: HeroSection;
  onChange: (hero: HeroSection) => void;
};

function updateSlide(
  hero: HeroSection,
  index: number,
  changes: Partial<HeroSlide>,
): HeroSection {
  return {
    ...hero,
    slides: hero.slides.map((slide, i) =>
      i === index ? { ...slide, ...changes } : slide,
    ),
  };
}

export function HeroEditor({ hero, onChange }: Props) {
  function moveSlide(index: number, direction: -1 | 1) {
    const target = index + direction;

    if (target < 0 || target >= hero.slides.length) return;

    const slides = [...hero.slides];

    [slides[index], slides[target]] = [
      slides[target],
      slides[index],
    ];

    onChange({ ...hero, slides });
  }

  function addSlide() {
    if (hero.slides.length >= 10) return;

    const slide: HeroSlide = {
      id: `hero-slide-${Date.now()}`,
      eyebrow: "New collection",
      title: "Your new hero slide",
      subtitle: "Add a description for this campaign.",
      primaryCta: {
        label: "Shop now",
        href: "/shop",
      },
      tone: "editorial",
      visual: {
        kind: "photo",
        media: {
          alt: "Hero campaign image",
        },
      },
    };

    onChange({
      ...hero,
      slides: [...hero.slides, slide],
    });
  }

  function removeSlide(index: number) {
    if (hero.slides.length <= 1) return;

    onChange({
      ...hero,
      slides: hero.slides.filter((_, i) => i !== index),
    });
  }

  return (
    <div className="grid max-w-4xl gap-5">
      <Card
        title="Hero settings"
        description="Manage the main homepage banner and automatic slide rotation."
      >
        <div className="grid gap-4">
          <Toggle
            label="Show hero banner"
            checked={hero.enabled}
            onChange={(enabled) =>
              onChange({ ...hero, enabled })
            }
          />

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">
              Hero heading
            </span>

            <input
              className="h-10 rounded-md border border-border bg-background px-3 text-sm"
              value={hero.heading}
              maxLength={500}
              onChange={(event) =>
                onChange({
                  ...hero,
                  heading: event.target.value,
                })
              }
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-sm font-medium">
              Slide interval (seconds)
            </span>

            <input
              type="number"
              min={2}
              max={60}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              value={hero.interval}
              onChange={(event) =>
                onChange({
                  ...hero,
                  interval: Number(event.target.value),
                })
              }
            />

            <span className="text-xs text-muted-foreground">
              Choose between 2 and 60 seconds.
            </span>
          </label>
        </div>
      </Card>

      {hero.slides.map((slide, index) => {
        // Keep the discriminated union narrowed inside event handlers.
        const photoVisual =
          slide.visual.kind === "photo" ? slide.visual : null;

        return (
          <Card
            key={slide.id}
            title={`Slide ${index + 1}: ${slide.title}`}
            description="Edit the content, links and appearance of this slide."
          >
            <div className="grid gap-4">
              <label className="grid gap-1.5">
                <span className="text-sm font-medium">
                  Eyebrow
                </span>

                <input
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  value={slide.eyebrow}
                  maxLength={500}
                  onChange={(event) =>
                    onChange(
                      updateSlide(hero, index, {
                        eyebrow: event.target.value,
                      }),
                    )
                  }
                />
              </label>

              <label className="grid gap-1.5">
                <span className="text-sm font-medium">
                  Title
                </span>

                <input
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  value={slide.title}
                  maxLength={500}
                  onChange={(event) =>
                    onChange(
                      updateSlide(hero, index, {
                        title: event.target.value,
                      }),
                    )
                  }
                />
              </label>

              <label className="grid gap-1.5">
                <span className="text-sm font-medium">
                  Subtitle
                </span>

                <textarea
                  rows={3}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm"
                  value={slide.subtitle}
                  maxLength={500}
                  onChange={(event) =>
                    onChange(
                      updateSlide(hero, index, {
                        subtitle: event.target.value,
                      }),
                    )
                  }
                />
              </label>

              <label className="grid gap-1.5">
                <span className="text-sm font-medium">
                  Visual tone
                </span>

                <select
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                  value={slide.tone}
                  onChange={(event) =>
                    onChange(
                      updateSlide(hero, index, {
                        tone: event.target.value as HeroSlide["tone"],
                      }),
                    )
                  }
                >
                  <option value="editorial">Editorial</option>
                  <option value="inverse">Inverse</option>
                  <option value="surface">Surface</option>
                </select>
              </label>

              <div className="border-t border-border pt-4">
                <p className="mb-3 text-sm font-semibold">
                  Primary button
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <span className="text-sm">Button label</span>

                    <input
                      className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                      value={slide.primaryCta.label}
                      maxLength={500}
                      onChange={(event) =>
                        onChange(
                          updateSlide(hero, index, {
                            primaryCta: {
                              ...slide.primaryCta,
                              label: event.target.value,
                            },
                          }),
                        )
                      }
                    />
                  </label>

                  <label className="grid gap-1.5">
                    <span className="text-sm">Button link</span>

                    <input
                      className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                      value={slide.primaryCta.href}
                      maxLength={2048}
                      onChange={(event) =>
                        onChange(
                          updateSlide(hero, index, {
                            primaryCta: {
                              ...slide.primaryCta,
                              href: event.target.value,
                            },
                          }),
                        )
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="mb-3 text-sm font-semibold">
                  Secondary button
                </p>

                <Toggle
                  label="Show secondary button"
                  checked={Boolean(slide.secondaryCta)}
                  onChange={(enabled) =>
                    onChange(
                      updateSlide(hero, index, {
                        secondaryCta: enabled
                          ? {
                              label: "Explore more",
                              href: "/shop",
                            }
                          : undefined,
                      }),
                    )
                  }
                />

                {slide.secondaryCta && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1.5">
                      <span className="text-sm">Button label</span>

                      <input
                        className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                        value={slide.secondaryCta.label}
                        maxLength={500}
                        onChange={(event) =>
                          onChange(
                            updateSlide(hero, index, {
                              secondaryCta: {
                                ...slide.secondaryCta!,
                                label: event.target.value,
                              },
                            }),
                          )
                        }
                      />
                    </label>

                    <label className="grid gap-1.5">
                      <span className="text-sm">Button link</span>

                      <input
                        className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                        value={slide.secondaryCta.href}
                        maxLength={2048}
                        onChange={(event) =>
                          onChange(
                            updateSlide(hero, index, {
                              secondaryCta: {
                                ...slide.secondaryCta!,
                                href: event.target.value,
                              },
                            }),
                          )
                        }
                      />
                    </label>
                  </div>
                )}
              </div>

              {photoVisual && (
                <div className="border-t border-border pt-4">
                  <p className="mb-3 text-sm font-semibold">
                    Campaign image
                  </p>

                  <div className="grid gap-3">
                    <label className="grid gap-1.5">
                      <span className="text-sm">
                        Desktop image URL
                      </span>

                      <input
                        className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                        value={photoVisual.media.desktopUrl ?? ""}
                        placeholder="https://example.com/hero-desktop.jpg"
                        maxLength={2048}
                        onChange={(event) =>
                          onChange(
                            updateSlide(hero, index, {
                              visual: {
                                kind: "photo",
                                media: {
                                  ...photoVisual.media,
                                  desktopUrl:
                                    event.target.value || undefined,
                                },
                              },
                            }),
                          )
                        }
                      />
                    </label>

                    <label className="grid gap-1.5">
                      <span className="text-sm">
                        Mobile image URL
                      </span>

                      <input
                        className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                        value={photoVisual.media.mobileUrl ?? ""}
                        placeholder="https://example.com/hero-mobile.jpg"
                        maxLength={2048}
                        onChange={(event) =>
                          onChange(
                            updateSlide(hero, index, {
                              visual: {
                                kind: "photo",
                                media: {
                                  ...photoVisual.media,
                                  mobileUrl:
                                    event.target.value || undefined,
                                },
                              },
                            }),
                          )
                        }
                      />
                    </label>

                    <label className="grid gap-1.5">
                      <span className="text-sm">
                        Image alt text
                      </span>

                      <input
                        className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                        value={photoVisual.media.alt}
                        maxLength={500}
                        onChange={(event) =>
                          onChange(
                            updateSlide(hero, index, {
                              visual: {
                                kind: "photo",
                                media: {
                                  ...photoVisual.media,
                                  alt: event.target.value,
                                },
                              },
                            }),
                          )
                        }
                      />
                    </label>
                  </div>
                </div>
              )}

              {slide.visual.kind === "products" && (
                <p className="rounded-md border border-border bg-background p-3 text-sm text-muted-foreground">
                  This slide uses a product-based visual. Its product source
                  is preserved and is not editable in this version.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => moveSlide(index, -1)}
                >
                  Move up
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={index === hero.slides.length - 1}
                  onClick={() => moveSlide(index, 1)}
                >
                  Move down
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={hero.slides.length <= 1}
                  onClick={() => removeSlide(index)}
                >
                  Remove slide
                </Button>
              </div>
            </div>
          </Card>
        );
      })}

      <div>
        <Button
          variant="secondary"
          onClick={addSlide}
          disabled={hero.slides.length >= 10}
        >
          Add hero slide
        </Button>

        <p className="mt-2 text-xs text-muted-foreground">
          {hero.slides.length} of 10 slides
        </p>
      </div>
    </div>
  );
}
