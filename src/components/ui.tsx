import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  return <button className={`button button--${variant} ${className}`} type={type} {...props} />;
}

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: ButtonVariant;
};

export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return <a className={`button button--${variant} ${className}`} {...props} />;
}

type BadgeTone = "neutral" | "success" | "warning" | "error" | "info";

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

type InputFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "aria-describedby" | "aria-invalid"> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

export function InputField({ id, label, hint, error, className = "", ...props }: InputFieldProps) {
  const descriptionId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <input {...props} id={id} aria-invalid={error ? true : undefined} aria-describedby={descriptionId} />
      {error ? <span className="field__error" id={`${id}-error`}>{error}</span> : hint ? <span className="field__hint" id={`${id}-hint`}>{hint}</span> : null}
    </div>
  );
}

type NavigationProps = {
  label: string;
  items: ReadonlyArray<{ href: string; label: string }>;
};

export function Navigation({ label, items }: NavigationProps) {
  return (
    <nav className="site-nav" aria-label={label}>
      {items.map((item) => <a href={item.href} key={item.href}>{item.label}</a>)}
    </nav>
  );
}

type ProductCardProps = {
  category: string;
  name: string;
  description: string;
  href: string;
  image?: { src: string; alt: string };
  price?: string;
  priceContent?: ReactNode;
};

export function ProductCard({ category, name, description, href, image, price, priceContent }: ProductCardProps) {
  return (
    <article className="product-card">
      <div className="product-card__image">
        {image ? <img src={image.src} alt={image.alt} /> : <span>Espaço para foto do produto</span>}
      </div>
      <div className="product-card__body">
        <span className="eyebrow">{category}</span>
        <h3>{name}</h3>
        <p>{description}</p>
        {priceContent ?? (price && <strong>{price}</strong>)}
        <div><a className="text-link" href={href}>Ver detalhes <span aria-hidden="true">↗</span></a></div>
      </div>
    </article>
  );
}
