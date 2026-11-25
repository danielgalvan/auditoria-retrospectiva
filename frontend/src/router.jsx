import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import App from "./App";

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
        element: lazyPage(pages.audit),
      },
      {
        path: "auditorias/segunda-consulta",
        element: lazyPage(pages.secondConsultationAudits),
      },
      {
        path: "auditorias/segunda-consulta/:auditNumber/ficha",
        element: lazyPage(pages.secondConsultationAuditSheet),
      },
      {
        path: "audits/:auditNumber",
        element: lazyPage(pages.auditDetail),
      },
      {
        path: "audits/:auditNumber/history",
        element: lazyPage(pages.auditHistory),
      },
      {
        path: "audits/:auditNumber/audit",
        element: lazyPage(pages.auditAccount),
      },
      {
        path: "audits/:auditNumber/messages",
        element: lazyPage(pages.auditMessages),
      },
      {
        path: "analyses/:analysisSequence/internal-messages",
        element: lazyPage(pages.internalMessages),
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
            element: lazyPage(pages.configurations),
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
