"use client";

import { PageTitle, useLanguage } from "./language";

export function SearchHeading() {
  const { search } = useLanguage().t;
  return (
    <>
      <PageTitle page={search.title} />
      <h1 className="px-3 py-3 font-heading text-3xl leading-none font-bold sm:px-5">{search.heading}</h1>
    </>
  );
}
