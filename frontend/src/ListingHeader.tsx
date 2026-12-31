import type { ReactNode } from "react";
import "./listing-pages.css";

type Props = {
  title: string;
  description: string;
  section: string;
  count?: number;
  action?: ReactNode;
};

export function ListingHeader({ title, description, section, count, action }: Props) {
  return <>
    <header className="listing-hero">
      <div>
        <p className="eyebrow">TALENTIQ WORKSPACE</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
    <div className="listing-section-head">
      <h2>{section}</h2>
      {count !== undefined && <span>{count}</span>}
    </div>
  </>;
}
