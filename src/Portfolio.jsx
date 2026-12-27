import { useState } from 'react';
import { links, about, availability, portrait, teams, projects, road, awards, skills } from './data.js';
import Wordmark from './Wordmark.jsx';
import EmailLink from './EmailLink.jsx';
import Entry, { External } from './Entry.jsx';
import Dataset from './Dataset.jsx';

function Header() {
  return <header className="page-header">
    <Wordmark/>
    <nav aria-label="Sections"><a href="#teams">Teams</a><a href="#projects">Projects</a><a href="#road">Road so far</a><a href="#contact">Contact</a></nav>
    <a className="sign-button" href="/">Take the drive</a>
  </header>;
}

function Intro() {
  return <section className="intro board">
    <div>
      <h1>Cary Li</h1>
      <p className="intro-about">{about}</p>
      <p className="intro-ask">{availability}</p>
      <p className="intro-links"><EmailLink className="link">Email me</EmailLink><External href={links.resume}>Résumé</External><External href={links.github}>GitHub</External><External href={links.linkedin}>LinkedIn</External><External href={links.devpost}>Devpost</External></p>
    </div>
    <img {...portrait}/>
  </section>;
}

function Teams() {
  const [utfr, solar] = teams;
  return <section id="teams" className="teams">
    <h2>Two race car teams</h2>
    <div className="team-utfr"><Entry entry={utfr}/><Dataset/></div>
    <div className="team-solar"><Entry entry={solar}/></div>
  </section>;
}

function Projects() {
  return <section id="projects" className="projects">
    <h2>Things I’ve built</h2>
    {projects.map(({ image, ...project }) => <div className="project" key={project.id}><img {...image} loading="lazy" decoding="async"/><Entry entry={project}/></div>)}
  </section>;
}

function Road() {
  return <section id="road" className="road-section">
    <h2>The road so far</h2>
    <ol className="road">{road.map(stop => <li key={stop.title}>
      <p className="road-when">{stop.when}</p>
      <div>
        <h3>{stop.title}</h3>
        {stop.role && <p className="entry-role">{stop.role}</p>}
        <p>{stop.text}</p>
        {stop.more?.map(line => <p key={line}>{line}</p>)}
        {stop.links && <p className="entry-links">{stop.links.map(([label, href]) => <External key={href} href={href}>{label}</External>)}</p>}
      </div>
    </li>)}</ol>
  </section>;
}

// Laid out like a distance sign: the place on the left, the number on the right.
function Awards() {
  return <section className="awards board" aria-labelledby="awards-title">
    <h2 id="awards-title">Awards</h2>
    <ul>{awards.map(award => <li key={award.name}><p><b>{award.name}</b><span>{award.detail}</span></p><strong>{award.value}</strong></li>)}</ul>
  </section>;
}

function Skills() {
  return <section className="skills"><h2>What I work with</h2><div>{skills.map(group => <div key={group.name}><h3>{group.name}</h3><p>{group.items.join(', ')}</p></div>)}</div></section>;
}

function Contact() {
  return <section id="contact" className="contact">
    <h2>Want to talk?</h2>
    <p>{availability} I’m also happy to just talk about cars, robots or anything you’re building.</p>
    <EmailLink className="contact-email">{links.email}</EmailLink>
    <p className="intro-links"><External href={links.resume}>Résumé</External><External href={links.github}>GitHub</External><External href={links.linkedin}>LinkedIn</External><External href={links.devpost}>Devpost</External></p>
  </section>;
}

export default function Portfolio() {
  return <>
    <a className="skip-link" href="#teams">Skip to my work</a>
    <Header/>
    <main><Intro/><Teams/><Projects/><Road/><Awards/><Skills/><Contact/></main>
  </>;
}
