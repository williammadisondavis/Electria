"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  categoryImages,
  formatMoney,
  vehicleCategories,
} from "@/lib/listing-view";
import styles from "./browse.module.css";

type ListingCard = {
  id: string;
  title: string;
  dailyRate: string;
  currency: string;
  city: string;
  area: string;
  category: keyof typeof categoryImages;
  photoUrl: string | null;
  ownerDisplayName: string;
  averageRating: number | null;
  reviewCount: number;
};

type ListingsResponse = {
  listings: ListingCard[];
  cities: string[];
  error?: string;
};

export default function Browse() {
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("price-low");
  const [result, setResult] = useState<{
    key: string;
    listings: ListingCard[];
    cities: string[];
    error: string;
  } | null>(null);

  const query = new URLSearchParams({ sort });
  if (city) query.set("city", city);
  if (category) query.set("type", category);
  if (maxPrice) query.set("maxPrice", maxPrice);
  const queryString = query.toString();
  const currentResult = result?.key === queryString ? result : null;
  const loading = currentResult === null;
  const error = currentResult?.error ?? "";
  const listings = currentResult?.listings ?? [];
  const activeCities = currentResult?.cities ?? [];

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/listings?${queryString}`, { signal: controller.signal })
      .then(async (response) => {
        const result = (await response.json()) as ListingsResponse;
        if (!response.ok)
          throw new Error(result.error ?? "Unable to load rides.");
        setResult({
          key: queryString,
          listings: result.listings,
          cities: result.cities,
          error: "",
        });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError")
          return;
        setResult({
          key: queryString,
          listings: [],
          cities: [],
          error:
            cause instanceof Error ? cause.message : "Unable to load rides.",
        });
      });

    return () => controller.abort();
  }, [queryString]);

  function resetFilters() {
    setCity("");
    setCategory("");
    setMaxPrice("");
    setSort("price-low");
  }

  return (
    <main className={"container page " + styles.page}>
      <section className={styles.hero} aria-labelledby="browse-title">
        <div className={styles.intro}>
          <p className="eyebrow">Atlanta &amp; Decatur</p>
          <h1 id="browse-title">Find a ride.</h1>
          <p>Rent e-bikes, scooters, and boards from local owners.</p>
          <a href="#listings" className="button accent">
            Explore rides <span aria-hidden="true">↓</span>
          </a>
        </div>
        <div className={styles.heroImage}>
          <Image
            src="/electria/hero.webp"
            alt="Black electric bicycle in profile"
            fill
            preload
            sizes="(max-width: 680px) 94vw, 55vw"
          />
        </div>
      </section>

      <section
        id="listings"
        aria-labelledby="listings-title"
        className={styles.listings}
      >
        <div className={styles.sectionTitle}>
          <h2 id="listings-title">Rides near you</h2>
          <button className={styles.clear} type="button" onClick={resetFilters}>
            Clear filters
          </button>
        </div>
        <div className={"panel " + styles.filters}>
          <label className="field">
            Pickup city
            <select
              value={city}
              onChange={(event) => setCity(event.target.value)}
            >
              <option value="">Any city</option>
              {activeCities.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Vehicle type
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All vehicle types</option>
              {vehicleCategories.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Max price per day
            <input
              type="number"
              min="0"
              max="1000"
              step="0.01"
              placeholder="Any price"
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
            />
          </label>
        </div>
        <div className={styles.resultBar}>
          <p className="muted" role="status">
            {loading
              ? "Loading rides…"
              : `${listings.length} ${listings.length === 1 ? "ride" : "rides"} found`}
          </p>
          <label className={"field " + styles.sort}>
            Sort by
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="featured">Recently added</option>
            </select>
          </label>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!loading && !error && listings.length > 0 ? (
          <div className={styles.grid}>
            {listings.map((listing) => (
              <Link
                href={"/listings/" + listing.id}
                className={styles.card}
                key={listing.id}
              >
                <div
                  className={styles.cardImage}
                  data-category={listing.category}
                >
                  <Image
                    src={listing.photoUrl ?? categoryImages[listing.category]}
                    alt=""
                    fill
                    unoptimized
                    sizes="(max-width: 550px) 95vw, (max-width: 960px) 47vw, 33vw"
                  />
                </div>
                <div className={styles.cardBody}>
                  <p className="eyebrow">
                    {listing.category} · {listing.city}
                  </p>
                  <div className={styles.cardTitle}>
                    <h3>{listing.title}</h3>
                    <span>
                      <strong>{formatMoney(listing.dailyRate)}</strong>
                      <span className="muted"> / day</span>
                    </span>
                  </div>
                  <p className={"muted " + styles.location}>
                    {listing.area} · {listing.ownerDisplayName}
                    {listing.averageRating !== null &&
                      ` · ★ ${listing.averageRating.toFixed(1)} (${listing.reviewCount})`}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : !loading && !error ? (
          <div className="empty">
            <h3>No rides match these filters.</h3>
            <p className="muted">Try another city, vehicle type, or price.</p>
            <button
              type="button"
              className="button secondary"
              onClick={resetFilters}
            >
              Clear filters
            </button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
