import Image from "next/image";

export default function Brand({ href = "/", className = "lg" }) {
  return (
    <a className={className} href={href}>
      <Image src="/logo.png" alt="" width={38} height={38} />
      <span className="brand-name">Expert<span>Thesis</span>Help</span>
    </a>
  );
}
