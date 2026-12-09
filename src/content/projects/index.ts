import type { Project } from "@/types/content";

// Beginner
import calculator from "./calculator";
import todoApp from "./todo-app";
import weatherDashboard from "./weather-dashboard";
import personalPortfolio from "./personal-portfolio";
import expenseTracker from "./expense-tracker";
import shoppingCart from "./shopping-cart";
// Intermediate
import ecommerceFrontend from "./ecommerce-frontend";
import adminDashboard from "./admin-dashboard";
import searchFilterApp from "./search-filter-app";
import promiseApiClient from "./promise-api-client";
import blogPlatform from "./blog-platform";
import restApiApp from "./rest-api-app";
import authApp from "./auth-app";
// Advanced
import bookingPlatform from "./booking-platform";
import realtimeChat from "./realtime-chat";
import multiTenantSaas from "./multi-tenant-saas";
import formBuilder from "./form-builder";
import analyticsDashboard from "./analytics-dashboard";
import aiKnowledgeAssistant from "./ai-knowledge-assistant";
// Expert
import notificationSystem from "./notification-system";
import scalableEcommerce from "./scalable-ecommerce";
import multiServiceApp from "./multi-service-app";
import ragApplication from "./rag-application";
import cloudNativeApp from "./cloud-native-app";

/** Project library. Each project lives in its own file in this folder. Ordered by tier, then difficulty. */
export const PROJECTS: Project[] = [
  calculator,
  todoApp,
  weatherDashboard,
  personalPortfolio,
  expenseTracker,
  shoppingCart,
  ecommerceFrontend,
  adminDashboard,
  searchFilterApp,
  promiseApiClient,
  blogPlatform,
  restApiApp,
  authApp,
  bookingPlatform,
  realtimeChat,
  multiTenantSaas,
  formBuilder,
  analyticsDashboard,
  aiKnowledgeAssistant,
  notificationSystem,
  scalableEcommerce,
  multiServiceApp,
  ragApplication,
  cloudNativeApp,
];
