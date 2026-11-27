import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import App from "./App";
import RequireAuditAccess from "./components/routeAccess/RequireAuditAccess";
import RequireSecondConsultationAccess from "./components/routeAccess/RequireSecondConsultationAccess";

const pages = {
  audit: lazy(() => import("./pages/audit/Audit")),
  secondConsultationAudits: lazy(
    () => import("./pages/auditSecondConsultation/AuditSecondConsultationPage"),
  ),
  secondConsultationAuditSheet: lazy(
    () => import("./pages/auditSecondConsultation/SecondConsultationAuditSheetPage"),
  ),
  catalogs: lazy(() => import("./pages/catalogs/CatalogsLayout")),
  auditDetail: lazy(() => import("./pages/auditDetail/AuditDetailPage")),
  auditHistory: lazy(() => import("./pages/auditHistory/AuditHistoryPage")),
  auditAccount: lazy(() => import("./pages/auditAccount/AuditAccountPage")),
  auditMessages: lazy(() => import("./pages/auditMessages/AuditMessagesPage")),
  internalMessages: lazy(() => import("./pages/internalAuditMessages/InternalAuditMessagesPage")),
  interchangeReport: lazy(() => import("./components/interchangeReport/InterchangeReport")),
  auditAttachments: lazy(() => import("./pages/auditAttachments/AuditAttachmentsPage")),
  auditProtocols: lazy(() => import("./pages/auditProtocols/AuditProtocolsPage")),
  auditProtocolItem: lazy(() => import("./pages/auditProtocolItem/AuditProtocolItemPage")),
  auditCriterionFinalization: lazy(
    () => import("./pages/auditCriterionFinalization/AuditCriterionFinalizationPage"),
  ),
  applicationLogs: lazy(() => import("./pages/applicationLogs/ApplicationLogs")),
  groupClassifications: lazy(
    () => import("./pages/groupClassifications/classifications/GroupClassificationsPage"),
  ),
  groupAuditors: lazy(() => import("./pages/groupClassifications/auditors/GroupAuditorsPage")),
  profileAuditors: lazy(() => import("./pages/profileAuditors/ProfileAuditorsPage")),
  discountReasons: lazy(() => import("./pages/discountReasons/DiscountReasonsPage")),
  tissGlosaReasons: lazy(() => import("./pages/tissGlosaReasons/TissGlosaReasonsPage")),
  releaseReasons: lazy(() => import("./pages/discountReasons/ReleaseReasonsPage")),
  usersAndTeam: lazy(() => import("./pages/usersAndTeam/UsersAndTeamPage")),
  profileSwitcher: lazy(() => import("./pages/profileSwitcher/ProfileSwitcherPage")),
  about: lazy(() => import("./pages/About")),
  configurations: lazy(() => import("./pages/configurations/ConfigurationsPage")),
  configurationsLayout: lazy(() => import("./pages/configurations/ConfigurationsLayout")),
  secondConsultationConfigurations: lazy(
    () => import("./pages/configurations/SecondConsultationConfigurationsPage"),
  ),
  occurrences: lazy(() => import("./pages/occurrences/OccurrencesPage")),
  auditCriteria: lazy(() => import("./pages/catalogs/AuditCriteriaPage")),
};
import Login from "./components/login/Login";
import ErrorPage from "./pages/errorPage/ErrorPage";

function lazyPage(Component) {
  return (
    <Suspense fallback={<p className="route-loading">Carregando...</p>}>
      <Component />
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/audits/:auditNumber/interchange-report",
    element: <App standalone />,
    children: [
      {
        index: true,
        element: lazyPage(pages.interchangeReport),
      },
    ],
  },
  {
    path: "/audits/:auditNumber/attachments",
    element: <App standalone />,
    children: [
      {
        index: true,
        element: lazyPage(pages.auditAttachments),
      },
    ],
  },
  {
    path: "/audits/:auditNumber/protocols",
    element: <App standalone />,
    children: [
      {
        index: true,
        element: lazyPage(pages.auditProtocols),
      },
    ],
  },
  {
    path: "/audits/:auditNumber/protocol-item",
    element: <App standalone />,
    children: [
      {
        index: true,
        element: lazyPage(pages.auditProtocolItem),
      },
    ],
  },
  {
    path: "/audits/criteria-finalization",
    element: <App standalone />,
    children: [
      {
        index: true,
        element: lazyPage(pages.auditCriterionFinalization),
      },
    ],
  },
  {
    path: "/",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: (
          <RequireAuditAccess>
            {lazyPage(pages.audit)}
          </RequireAuditAccess>
        ),
      },
      {
        path: "auditorias/segunda-consulta",
        element: (
          <RequireSecondConsultationAccess>
            {lazyPage(pages.secondConsultationAudits)}
          </RequireSecondConsultationAccess>
        ),
      },
      {
        path: "auditorias/segunda-consulta/:auditNumber/ficha",
        element: (
          <RequireSecondConsultationAccess>
            {lazyPage(pages.secondConsultationAuditSheet)}
          </RequireSecondConsultationAccess>
        ),
      },
      {
        path: "audits/:auditNumber",
        element: <RequireAuditAccess>{lazyPage(pages.auditDetail)}</RequireAuditAccess>,
      },
      {
        path: "audits/:auditNumber/history",
        element: <RequireAuditAccess>{lazyPage(pages.auditHistory)}</RequireAuditAccess>,
      },
      {
        path: "audits/:auditNumber/audit",
        element: <RequireAuditAccess>{lazyPage(pages.auditAccount)}</RequireAuditAccess>,
      },
      {
        path: "audits/:auditNumber/messages",
        element: <RequireAuditAccess>{lazyPage(pages.auditMessages)}</RequireAuditAccess>,
      },
      {
        path: "analyses/:analysisSequence/internal-messages",
        element: <RequireAuditAccess>{lazyPage(pages.internalMessages)}</RequireAuditAccess>,
      },
      {
        path: "logs",
        element: lazyPage(pages.applicationLogs),
      },
      {
        path: "trocar-perfil",
        element: lazyPage(pages.profileSwitcher),
      },
      {
        path: "cadastros",
        element: lazyPage(pages.catalogs),
        children: [
          {
            path: "grupos",
            element: lazyPage(pages.groupClassifications),
          },
          {
            path: "grupos/:classificationSequence",
            element: lazyPage(pages.groupAuditors),
          },
          {
            path: "perfis",
            element: lazyPage(pages.profileAuditors),
          },
          {
            path: "usuarios",
            element: <Navigate to="/cadastros/equipe-usuarios" replace />,
          },
          {
            path: "motivos-glosa",
            element: lazyPage(pages.discountReasons),
          },
          {
            path: "motivos-glosa-tiss",
            element: lazyPage(pages.tissGlosaReasons),
          },
          {
            path: "motivos-glosa/:motiveSequence",
            element: lazyPage(pages.discountReasons),
          },
          {
            path: "motivos-liberacao",
            element: lazyPage(pages.releaseReasons),
          },
          {
            path: "motivos-liberacao/:motiveSequence",
            element: lazyPage(pages.releaseReasons),
          },
          {
            path: "medicos-intercambio",
            element: <Navigate to="/cadastros/equipe-usuarios" replace />,
          },
          {
            path: "equipe-usuarios",
            element: lazyPage(pages.usersAndTeam),
          },
          {
            path: "configuracoes",
            element: lazyPage(pages.configurationsLayout),
            children: [
              {
                index: true,
                element: <Navigate to="auditoria" replace />,
              },
              {
                path: "auditoria",
                element: lazyPage(pages.configurations),
              },
              {
                path: "auditoria-segunda-consulta",
                element: lazyPage(pages.secondConsultationConfigurations),
              },
            ],
          },
          {
            path: "ocorrencias",
            element: lazyPage(pages.occurrences),
          },
          {
            path: "criterios-auditoria",
            element: lazyPage(pages.auditCriteria),
          },
        ],
      },
      {
        path: "about",
        element: lazyPage(pages.about),
      },
    ],
  },
]);

export default router;
