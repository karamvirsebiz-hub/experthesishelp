"use client";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Calculator from "@/components/Calculator";
import Subjects from "@/components/Subjects";
import AcademicSupport from "@/components/AcademicSupport";
import Steps from "@/components/Steps";
import Timer from "@/components/Timer";
import Faq from "@/components/Faq";
import Inquiry from "@/components/Inquiry";
import Footer from "@/components/Footer";
import { getPricing } from "@/lib/api";
import useReveal from "@/hooks/useReveal";

export default function Home() {
  const cur = "INR";
  const [subject, setSubject] = useState("Computer Science & IT");
  const [quote, setQuote] = useState({ summary: "", service: "" });
  const [catalog, setCatalog] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  useReveal();

  useEffect(() => {
    getPricing()
      .then(({ subjects }) => {
        setCatalog(subjects);
        setSubject((current) => subjects.some((item) => item.name === current) ? current : subjects[0]?.name || "");
      })
      .catch((error) => setCatalogError(error.message));
  }, []);

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const pickSubject = (k) => { setSubject(k); scrollTo("calc"); };

  return (
    <>
      <Header />
      <div className="w" id="top">
        <Hero />
        <Calculator catalog={catalog} catalogError={catalogError} cur={cur} subject={subject} setSubject={setSubject} setQuote={setQuote} onRequest={() => scrollTo("inq")} />
        <Subjects cur={cur} catalog={catalog} onPick={pickSubject} />
        <AcademicSupport />
        <Steps />
        <Timer />
        <Faq />
        <Inquiry quote={quote} />
      </div>
      <Footer />
    </>
  );
}
