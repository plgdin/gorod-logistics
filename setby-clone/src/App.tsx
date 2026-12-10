import { useEffect } from "react";
import Loader from "./components/Loader";
import Nav from "./components/Nav";
import Menu from "./components/Menu";
import Stage from "./components/Stage";
import Hero from "./sections/Hero";
import About from "./sections/About";
import Journey from "./sections/Journey";
import Projects from "./sections/Projects";
import Footer from "./sections/Footer";
import { initSetby } from "./lib/setby";

export default function App() {
  useEffect(() => initSetby(), []);

  return (
    <>
      <Loader />
      <Nav />
      <Menu />
      <Stage />
      <main id="top">
        <Hero />
        <About />
        <Journey />
        <Projects />
        <Footer />
      </main>
    </>
  );
}
