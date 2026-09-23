import DayRating from "../components/DayRating";
import Features from "../components/Features";
import GrowthMap from "../components/GrowthMap";
import Hero from "../components/Hero";
import Marquee from "../components/Marquee";
import Quote from "../components/Quote";
import Stats from "../components/Stats";

export default function Home() {
  return (
    <>
      <Hero />
      <Marquee />
      <Features />
      <Quote />
      <DayRating />
      <GrowthMap />
      <Stats />
    </>
  );
}
