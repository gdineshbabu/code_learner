import type { Course } from "@/types/content";
import javascript from "./javascript";
import typescript from "./typescript";
import html from "./html";
import css from "./css";
import react from "./react";
import nextjs from "./nextjs";
import nodejs from "./nodejs";
import express from "./express";
import nestjs from "./nestjs";
import restApis from "./rest-apis";
import graphql from "./graphql";
import postgresql from "./postgresql";
import databaseDesign from "./database-design";
import redis from "./redis";
import git from "./git";
import dsa from "./dsa";
import systemDesign from "./system-design";
import aws from "./aws";
import devops from "./devops";
import docker from "./docker";
import kubernetes from "./kubernetes";
import cicd from "./cicd";
import generativeAi from "./generative-ai";
import python from "./python";
import softwareEngineering from "./software-engineering";

/** Every course, in catalogue order. Add new technologies here. */
export const COURSES: Course[] = [
  javascript,
  typescript,
  html,
  css,
  react,
  nextjs,
  nodejs,
  express,
  nestjs,
  restApis,
  graphql,
  postgresql,
  databaseDesign,
  redis,
  git,
  dsa,
  systemDesign,
  aws,
  devops,
  docker,
  kubernetes,
  cicd,
  generativeAi,
  python,
  softwareEngineering,
];
