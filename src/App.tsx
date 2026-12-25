import { lazy, Suspense, type ReactNode } from "react";
import { Routes, Route, Navigate} from "react-router-dom";
import {ThemeProvider} from "@/components/ThemeProvider.tsx";
import MainLayout from "@/components/MainLayout";
import Login from "@/pages/Login.tsx";
import Register from "@/pages/Register.tsx";
import ProtectedRoute from "@/components/ProtectedRoute.tsx";
import Dashboard from "@/pages/Dashboard.tsx";
import GenerateQuestion from "@/pages/GenerateQuestion.tsx";
import Documents from "@/pages/Documents.tsx";
import MyQuizzes from "./pages/MyQuizzes";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import ExamPlans from "./pages/ExamPlans";
import DocumentView from "./pages/DocumentView";
import Integrations from "./pages/Integrations";
import IntegrationCallback from "./pages/IntegrationCallback";
import Mail from "./pages/Mail";
import Classroom from "./pages/Classroom";
import Tasks from "./pages/Tasks";
import Dialogs from "@/components/Dialogs";
import {Toaster} from "@/components/ui/sonner.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";

// Pages that render Markdown/LaTeX load the markdown + KaTeX bundle on demand
const ChatAgent = lazy(() => import("@/pages/ChatAgent.tsx"));
const FlashcardPage = lazy(() => import("@/pages/Flashcard.tsx"));
const QuizTake = lazy(() => import("@/pages/QuizTake.tsx"));
const Notebook = lazy(() => import("@/pages/Notebook.tsx"));
const NotebookPage = lazy(() => import("@/pages/NotebookPage.tsx"));
const Review = lazy(() => import("@/pages/Review.tsx"));
// The calendar library is only needed here
const Calendar = lazy(() => import("@/pages/Calendar.tsx"));

const withSuspense = (page: ReactNode) => (
    <Suspense fallback={<div className="flex justify-center py-12"><Spinner className="h-6 w-6"/></div>}>
        {page}
    </Suspense>
);


export default function App() {
    return (
        <ThemeProvider>
            <Routes>
                <Route path="/login" element={<Login/>}/>
                <Route path="/register" element={<Register/>}/>

                <Route element={<ProtectedRoute/>}>
                    <Route element={<MainLayout/>}>
                        <Route path="/" element={<Navigate to="/dashboard" replace/>}/>
                        <Route path="/dashboard" element={<Dashboard/>}/>
                        <Route path="/generate-questions" element={<GenerateQuestion/>}/>
                        <Route path="/notebook" element={withSuspense(<Notebook/>)}/>
                        <Route path="/notebook/:pageId" element={withSuspense(<NotebookPage/>)}/>
                        <Route path="/review" element={withSuspense(<Review/>)}/>
                        <Route path="/plans" element={<ExamPlans/>}/>
                        <Route path="/calendar" element={withSuspense(<Calendar/>)}/>
                        <Route path="/flashcards" element={withSuspense(<FlashcardPage/>)}/>
                        <Route path="/knowledge-base" element={<Documents/>}/>
                        <Route path="/knowledge-base/:docId" element={<DocumentView/>}/>
                        <Route path="/chat" element={withSuspense(<ChatAgent/>)}/>
                        <Route path="/my-quizzes" element={<MyQuizzes/>}/>
                        <Route path="/my-quizzes/:quizId" element={withSuspense(<QuizTake/>)}/>
                        <Route path="/tasks" element={<Tasks/>}/>
                        <Route path="/classroom" element={<Classroom/>}/>
                        <Route path="/mail" element={<Mail/>}/>
                        <Route path="/integrations" element={<Integrations/>}/>
                        <Route path="/integrations/callback" element={<IntegrationCallback/>}/>
                        <Route path="/settings" element={<Settings/>}/>
                        <Route path="/admin" element={<Admin/>}/>
                    </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace/>}/>
            </Routes>
            <Dialogs/>
            <Toaster richColors position="top-right"/>
        </ThemeProvider>
    );
}
