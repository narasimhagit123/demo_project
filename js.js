import React, { useState, useEffect, useCallback, useMemo } from 'react';
import DOMPurify from 'dompurify';

// --- Firebase Imports ---
// This app uses Firebase for authentication and database
// Switched to esm.sh to resolve dynamic require errors
import { initializeApp } from "https://esm.sh/firebase@10.12.2/app";
import {
    getAuth,
    signInAnonymously,
    signInWithCustomToken,
    onAuthStateChanged,
    setPersistence,
    browserSessionPersistence
} from "https://esm.sh/firebase@10.12.2/auth";
import {
    getFirestore,
    doc,
    setDoc,
    onSnapshot,
    setLogLevel
} from "https://esm.sh/firebase@10.12.2/firestore";

// --- Charting Library Import ---
// Using Recharts as requested for dashboards
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'https://esm.sh/recharts@2.12.7';

// --- Icon Imports ---
// Using Lucide icons for a clean UI
import {
    Home,
    User,
    Briefcase,
    Map,
    BookOpen,
    CheckCircle,
    Award,
    TrendingUp,
    Brain,
    MessageSquare,
    Loader2,
    AlertTriangle,
    Send,
    Sparkles,
    ArrowRight,
    ClipboardList
} from 'https://esm.sh/lucide-react@0.395.0';


// --- Firebase Configuration ---
// IMPORTANT: Replace with your own Firebase project config.
// This is a placeholder and will not work.
// You MUST get this from your Firebase project settings.
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_AUTH_DOMAIN",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// --- Injected Canvas Variables ---
// These variables are provided by the environment (Canvas).
// __app_id is used to create unique database paths.
// __initial_auth_token is used for seamless authentication.
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-career-guide-app';
const injectedFirebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : firebaseConfig;
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Initialize Firebase
let app;
let auth;
let db;
try {
    app = initializeApp(injectedFirebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    setLogLevel('debug'); // Enable detailed Firestore logs
} catch (e) {
    console.error("Firebase initialization error:", e);
}

// --- Mock Data ---
// Mock data for the dashboard charts
const progressData = [
    { name: 'Python', progress: 80, goal: 100 },
    { name: 'React', progress: 60, goal: 100 },
    { name: 'Data Structures', progress: 45, goal: 100 },
    { name: 'UI/UX Design', progress: 30, goal: 100 },
];

// Mock data for the personality quiz
const quizQuestions = [
    {
        id: 'interests',
        text: 'What kind of activities do you enjoy most in your free time?',
        options: [
            { text: 'Building things (code, electronics, or furniture)', value: 'technical' },
            { text: 'Creating art, music, or writing stories', value: 'creative' },
            { text: 'Helping or teaching others', value: 'social' },
            { text: 'Analyzing data and solving complex problems', value: 'analytical' },
            { text: 'Organizing events, leading a team, or starting a business', value: 'leadership' },
        ],
    },
    {
        id: 'strengths',
        text: 'What do you consider your greatest strength?',
        options: [
            { text: 'Logical reasoning and math', value: 'analytical' },
            { text: 'Communicating and empathizing with people', value: 'social' },
            { text: 'Imagination and original thinking', value: 'creative' },
            { text: 'Persistence and attention to detail', value: 'technical' },
            { text: 'Strategic planning and persuasion', value: 'leadership' },
        ],
    },
    {
        id: 'environment',
        text: 'What kind of work environment do you prefer?',
        options: [
            { text: 'A flexible, remote-first environment', value: 'remote' },
            { text: 'A collaborative, bustling office with a strong team culture', value: 'office' },
            { text: 'A quiet, focused space where I can work independently', value: 'independent' },
            { text: 'A dynamic, fast-paced setting like a startup', value: 'startup' },
            { text: 'A stable, structured corporate environment', value: 'corporate' },
        ],
    },
    {
        id: 'lifestyle',
        text: 'What is most important to you in a career?',
        options: [
            { text: 'High earning potential and financial security', value: 'salary' },
            { text: 'Work-life balance and flexibility', value: 'balance' },
            { text: 'Making a positive impact on the world or society', value: 'impact' },
            { text: 'Continuous learning and intellectual challenge', value: 'learning' },
            { text: 'Clear path for advancement and climbing the ladder', value: 'advancement' },
        ],
    },
];

// --- Helper Components ---

/**
 * A simple loading spinner component
 */
const LoadingSpinner = ({ size = '8' }) => (
    <Loader2 className={`w-${size} h-${size} animate-spin text-indigo-500`} />
);

/**
 * A message box for alerts, errors, or info
 */
const MessageBox = ({ type, title, children }) => {
    const SvgIcon = {
        error: AlertTriangle,
        success: CheckCircle,
        info: Sparkles,
    }[type];

    const colors = {
        error: 'bg-red-50 border-red-200 text-red-800',
        success: 'bg-green-50 border-green-200 text-green-800',
        info: 'bg-blue-50 border-blue-200 text-blue-800',
    }[type];

    const iconColors = {
        error: 'text-red-500',
        success: 'text-green-500',
        info: 'text-blue-500',
    }[type];

    return (
        <div className={`my-4 rounded-lg border-l-4 p-4 ${colors}`} role="alert">
            <div className="flex">
                <div className="flex-shrink-0">
                    <SvgIcon className={`h-5 w-5 ${iconColors}`} />
                </div>
                <div className="ml-3">
                    <p className="font-medium">{title}</p>
                    <div className="mt-2 text-sm">{children}</div>
                </div>
            </div>
        </div>
    );
};

/**
 * A single card for displaying a resource or job
 */
const InfoCard = ({ title, description, url, type, icon }) => {
    const iconMap = {
        resource: BookOpen,
        job: Briefcase,
        course: Award,
        // video: VideoIcon // supply a real icon component if you want video
    };
    const IconComponent = iconMap[type] ?? BookOpen;

    return (
        <div className="flex rounded-lg border border-gray-200 bg-white shadow-sm transition-all hover:shadow-md">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-l-lg bg-indigo-500 text-white">
                {icon || <IconComponent className="h-8 w-8" />}
            </div>
            <div className="flex-1 p-4">
                <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
                <p className="mt-1 text-sm text-gray-600">{description}</p>
                {url && (
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center text-sm font-medium text-indigo-600 hover:text-indigo-800"
                    >
                        Learn More <ArrowRight className="ml-1 h-4 w-4" />
                    </a>
                )}
            </div>
        </div>
    );
};

// --- Main Page Components ---

/**
 * The Header and Navigation component
 */
const AppHeader = ({ currentPage, setCurrentPage, careerGoal }) => {
    const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: Home },
        { id: 'roadmap', label: 'My Roadmap', icon: Map },
        { id: 'resources', label: 'Resources', icon: BookOpen },
        { id: 'jobs', label: 'Opportunities', icon: Briefcase },
    ];

    const hasCareer = !!careerGoal;

    return (
        <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
            <nav className="mx-auto flex max-w-7xl items-center justify-between p-4">
                <div className="flex items-center space-x-2">
                    <Brain className="h-8 w-8 text-indigo-600" />
                    <h1 className="text-2xl font-bold text-gray-900">CareerGuideAI</h1>
                </div>
                <div className="hidden items-center space-x-1 rounded-lg bg-gray-100 p-1 md:flex">
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            disabled={!hasCareer && item.id !== 'dashboard'}
                            onClick={() => setCurrentPage(item.id)}
                            className={`flex items-center space-x-2 rounded-md px-3 py-2 text-sm font-medium transition-colors
                ${currentPage === item.id
                                    ? 'bg-white text-indigo-600 shadow-sm'
                                    : 'text-gray-600 hover:text-gray-900'
                                }
                ${!hasCareer && item.id !== 'dashboard'
                                    ? 'cursor-not-allowed opacity-50'
                                    : 'hover:bg-white/50'
                                }
              `}
                        >
                            <item.icon className="h-4 w-4" />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
                <div className="flex items-center space-x-2">
                    <User className="h-8 w-8 rounded-full bg-gray-200 p-1.5 text-gray-600" />
                </div>
            </nav>
            {/* Mobile Nav */}
            <div className="fixed bottom-0 left-0 z-20 w-full border-t border-gray-200 bg-white md:hidden">
                <div className="grid grid-cols-4">
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            disabled={!hasCareer && item.id !== 'dashboard'}
                            onClick={() => setCurrentPage(item.id)}
                            className={`flex flex-col items-center py-2 text-xs font-medium
                ${currentPage === item.id ? 'text-indigo-600' : 'text-gray-500'}
                ${!hasCareer && item.id !== 'dashboard'
                                    ? 'cursor-not-allowed opacity-30'
                                    : ''
                                }
              `}
                        >
                            <item.icon className="h-5 w-5" />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        </header>
    );
};

/**
 * The Aptitude/Personality Quiz component
 */
const CareerQuiz = ({ onQuizComplete, loading }) => {
    const [step, setStep] = useState(0);
    const [answers, setAnswers] = useState({});
    const [error, setError] = useState(null);

    const currentQuestion = quizQuestions[step];

    const handleSelect = (optionValue) => {
        setAnswers({ ...answers, [currentQuestion.id]: optionValue });
        setError(null);
    };

    const nextStep = () => {
        if (!answers[currentQuestion.id]) {
            setError('Please select an option to continue.');
            return;
        }
        if (step < quizQuestions.length - 1) {
            setStep(step + 1);
        } else {
            // Last step, submit
            onQuizComplete(answers);
        }
    };

    const progress = ((step + 1) / quizQuestions.length) * 100;

    return (
        <div className="mx-auto w-full max-w-2xl rounded-lg border border-gray-200 bg-white shadow-lg">
            <div className="p-6 sm:p-8">
                <div className="mb-6">
                    <p className="text-sm font-semibold text-indigo-600">
                        Step {step + 1} of {quizQuestions.length}
                    </p>
                    <div className="mt-2 h-2 w-full rounded-full bg-gray-200">
                        <div
                            className="h-2 rounded-full bg-indigo-600 transition-all duration-300"
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                </div>

                <h2 className="text-2xl font-semibold text-gray-800">{currentQuestion.text}</h2>

                {error && (
                    <div className="mt-4 text-sm text-red-600">{error}</div>
                )}

                <div className="mt-6 space-y-4">
                    {currentQuestion.options.map((option) => (
                        <button
                            key={option.value}
                            onClick={() => handleSelect(option.value)}
                            className={`flex w-full items-center rounded-lg border p-4 text-left transition-all
                ${answers[currentQuestion.id] === option.value
                                    ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500'
                                    : 'border-gray-300 bg-white hover:bg-gray-50'
                                }
              `}
                        >
                            <span className="flex-1 text-base font-medium text-gray-700">{option.text}</span>
                            {answers[currentQuestion.id] === option.value && (
                                <CheckCircle className="h-5 w-5 flex-shrink-0 text-indigo-600" />
                            )}
                        </button>
                    ))}
                </div>

                <div className="mt-8 border-t border-gray-200 pt-6">
                    <button
                        onClick={nextStep}
                        disabled={loading}
                        className="flex w-full items-center justify-center rounded-lg bg-indigo-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-400"
                    >
                        {loading ? (
                            <LoadingSpinner size="6" />
                        ) : (
                            <>
                                {step === quizQuestions.length - 1 ? 'Find My Career' : 'Next'}
                                {step < quizQuestions.length - 1 && <ArrowRight className="ml-2 h-5 w-5" />}
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

/**
 * The main Dashboard component
 */
const Dashboard = ({ careerGoal, setCareerGoal, onGenerateRoadmap, aiLoading, aiSuggestions, userId }) => {
    return (
        <div className="space-y-6">
            <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col items-start justify-between sm:flex-row">
                    <div>
                        <h2 className="text-2xl font-semibold text-gray-900">Welcome to your Dashboard</h2>
                        <p className="mt-1 text-gray-600">Your User ID: <span className="font-mono text-sm bg-gray-100 p-1 rounded">{userId || 'Loading...'}</span></p>
                    </div>
                    <button className="mt-4 flex-shrink-0 rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 sm:mt-0">
                        Edit Profile
                    </button>
                </div>
            </div>

            {aiLoading && (
                <div className="flex flex-col items-center justify-center rounded-lg border border-gray-200 bg-white p-12 shadow-sm">
                    <LoadingSpinner size="12" />
                    <p className="mt-4 text-lg font-medium text-gray-700">Finding your perfect career...</p>
                    <p className="text-gray-500">The AI is analyzing your preferences.</p>
                </div>
            )}

            {aiSuggestions && (
                <MessageBox type="info" title="Your Career Suggestions">
                    <p className="mb-4">
                        Based on your quiz answers, here are a few careers that might be a great fit for you.
                        Click one to set it as your goal and generate a learning roadmap!
                    </p>
                    <div className="prose prose-blue" dangerouslySetInnerHTML={{ __html: aiSuggestions.text }} />
                    {/* This is a simple way to make careers clickable. 
            A more robust solution would parse the AI output into JSON.
          */}
                    <div className="mt-4 flex flex-wrap gap-2">
                        {aiSuggestions.careers.map((career) => (
                            <button
                                key={career}
                                onClick={() => {
                                    setCareerGoal(career);
                                    onGenerateRoadmap(career);
                                }}
                                className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
                            >
                                Choose: {career}
                            </button>
                        ))}
                    </div>
                </MessageBox>
            )}

            {careerGoal && !aiSuggestions && (
                <>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        {/* Current Goal */}
                        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm lg:col-span-2">
                            <h3 className="text-lg font-semibold text-gray-800">Your Current Goal</h3>
                            <p className="mt-2 text-4xl font-bold text-indigo-600">{careerGoal}</p>
                            <p className="mt-2 text-gray-600">
                                You're on the path to becoming a {careerGoal}. Your personalized roadmap
                                and resources are ready for you.
                            </p>
                            <button
                                onClick={() => setCareerGoal(null)}
                                className="mt-4 text-sm font-medium text-gray-600 hover:text-gray-900"
                            >
                                Want to change your goal? (Retake Quiz)
                            </button>
                        </div>

                        {/* Quick Actions */}
                        <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                            <h3 className="text-lg font-semibold text-gray-800">Quick Actions</h3>
                            <button className="flex w-full items-center space-x-3 rounded-lg bg-indigo-50 p-3 text-indigo-700 transition-colors hover:bg-indigo-100">
                                <ClipboardList className="h-5 w-5" />
                                <span className="font-medium">Log My Progress</span>
                            </button>
                            <button className="flex w-full items-center space-x-3 rounded-lg bg-gray-50 p-3 text-gray-700 transition-colors hover:bg-gray-100">
                                <MessageSquare className="h-5 w-5" />
                                <span className="font-medium">Ask AI Mentor</span>
                            </button>
                        </div>
                    </div>

                    {/* Progress Chart */}
                    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                        <h3 className="text-lg font-semibold text-gray-800">Your Skill Progress (Sample)</h3>
                        <p className="text-sm text-gray-500">This chart shows your self-reported progress on key skills.</p>
                        <div className="mt-4 h-80 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={progressData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                                    <XAxis dataKey="name" stroke="#6b7280" />
                                    <YAxis stroke="#6b7280" />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: 'white', borderRadius: '0.5rem', borderColor: '#e5e7eb' }}
                                        labelStyle={{ color: '#111827', fontWeight: '600' }}
                                    />
                                    <Legend />
                                    <Bar dataKey="progress" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                                    <Bar dataKey="goal" fill="#e0e7ff" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};


/**
 * The Roadmap component
 */
const Roadmap = ({ careerGoal, roadmap, onGenerateRoadmap, aiLoading }) => {
    if (aiLoading) {
        return (
            <div className="flex flex-col items-center justify-center rounded-lg border border-gray-200 bg-white p-12 shadow-sm">
                <LoadingSpinner size="12" />
                <p className="mt-4 text-lg font-medium text-gray-700">Generating your personalized roadmap...</p>
                <p className="text-gray-500">The AI is crafting your step-by-step plan.</p>
            </div>
        );
    }

    if (!roadmap) {
        return (
            <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-white p-12 text-center shadow-sm">
                <Map className="h-16 w-16 text-gray-400" />
                <h3 className="mt-4 text-xl font-semibold text-gray-800">No Roadmap Generated Yet</h3>
                <p className="mt-2 text-gray-500">
                    Once you have a career goal, your personalized learning roadmap will appear here.
                </p>
                <button
                    onClick={() => onGenerateRoadmap(careerGoal)}
                    disabled={!careerGoal}
                    className="mt-6 flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-400"
                >
                    <Sparkles className="mr-2 h-5 w-5" />
                    Generate Roadmap for {careerGoal || '...'}
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="text-3xl font-bold text-gray-900">Your Roadmap to: {careerGoal}</h2>
                <p className="mt-2 text-gray-600">
                    Here is a step-by-step guide generated by AI, based on current industry trends.
                </p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                {/* We use prose to style the AI-generated HTML/Markdown */}
                <div
                    className="prose prose-indigo max-w-none"
                    dangerouslySetInnerHTML={{ __html: roadmap.text }}
                />
            </div>
        </div>
    );
};

/**
 * The Resources and Jobs components (using a shared component)
 */
const AiFinder = ({
    title,
    description,
    icon,
    actionText,
    careerGoal,
    onGenerate,
    aiLoading,
    aiResult
}) => {
    const IconComponent = icon;

    return (
        <div className="space-y-6">
            <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex items-center space-x-4">
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                        <IconComponent className="h-6 w-6" />
                    </div>
                    <div>
                        <h2 className="text-3xl font-bold text-gray-900">{title}</h2>
                        <p className="mt-1 text-gray-600">{description}</p>
                    </div>
                </div>
                <button
                    onClick={onGenerate}
                    disabled={aiLoading}
                    className="mt-6 flex w-full items-center justify-center rounded-lg bg-indigo-600 px-5 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-400 sm:w-auto"
                >
                    {aiLoading ? (
                        <LoadingSpinner size="6" />
                    ) : (
                        <>
                            <Sparkles className="mr-2 h-5 w-5" />
                            {actionText}
                        </>
                    )}
                </button>
            </div>

            {aiLoading && (
                <div className="flex flex-col items-center justify-center rounded-lg border border-gray-200 bg-white p-12 shadow-sm">
                    <LoadingSpinner size="12" />
                    <p className="mt-4 text-lg font-medium text-gray-700">Searching the web...</p>
                    <p className="text-gray-500">The AI is finding the latest opportunities and resources.</p>
                </div>
            )}

            {aiResult && (
                <div className="space-y-4">
                    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                        <h3 className="text-xl font-semibold text-gray-800">AI Suggestions</h3>
                        <div
                            className="prose prose-indigo mt-4 max-w-none"
                            dangerouslySetInnerHTML={{ __html: aiResult.text }}
                        />
                    </div>

                    {aiResult.sources && aiResult.sources.length > 0 && (
                        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
                            <h3 className="text-xl font-semibold text-gray-800">Curated Links & Sources</h3>
                            <p className="text-sm text-gray-500">
                                These links are provided by Google Search as sources for the AI's response.
                            </p>
                            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                                {aiResult.sources.map((source, index) => (
                                    <InfoCard
                                        key={index}
                                        title={source.title}
                                        description={source.uri}
                                        url={source.uri}
                                        type="resource"
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};


// --- Main App Component ---

export default function App() {
    const [currentPage, setCurrentPage] = useState('dashboard');
    const [firebaseServices, setFirebaseServices] = useState({ db: null, auth: null, userId: null });
    const [isAuthReady, setIsAuthReady] = useState(false);

    // --- App State ---
    const [careerGoal, setCareerGoal] = useState(null); // e.g., "Software Engineer"
    const [userProfile, setUserProfile] = useState({}); // Holds quiz answers

    // --- AI-Generated Content State ---
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState(null);

    const [aiQuizSuggestions, setAiQuizSuggestions] = useState(null);
    const [aiRoadmap, setAiRoadmap] = useState(null);
    const [aiResources, setAiResources] = useState(null);
    const [aiJobs, setAiJobs] = useState(null);

    // --- 1. Firebase Authentication Effect ---
    useEffect(() => {
        if (!auth) return;
        let unsubscribe = () => { };
        setPersistence(auth, browserSessionPersistence)
            .then(() => {
                unsubscribe = onAuthStateChanged(auth, async (user) => {
                    if (user) {
                        setFirebaseServices({ db, auth, userId: user.uid });
                        setIsAuthReady(true);
                    } else {
                        try {
                            if (initialAuthToken) {
                                await signInWithCustomToken(auth, initialAuthToken);
                            } else {
                                await signInAnonymously(auth);
                            }
                        } catch (error) {
                            console.error("Firebase sign-in error:", error);
                            setAiError({ title: "Authentication Error", message: "Could not sign in to save progress." });
                        }
                    }
                });
            })
            .catch((err) => console.error("Firebase persistence error:", err));

        return () => {
            try { unsubscribe(); } catch (e) { }
        };
    }, [auth]);

    // --- 2. Firebase Firestore Data Loading Effect ---
    useEffect(() => {
        if (!isAuthReady || !firebaseServices.db || !firebaseServices.userId) {
            console.log("Firestore listener: Waiting for auth...");
            return;
        }

        console.log(`Firestore listener: Attaching snapshot for user ${firebaseServices.userId}`);

        // Path to the user's private data
        const userDocRef = doc(db, 'artifacts', appId, 'users', firebaseServices.userId, 'profile', 'main');

        const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                console.log("Firestore listener: Data received:", data);
                setCareerGoal(data.careerGoal || null);
                setUserProfile(data.userProfile || {});
                setAiRoadmap(data.aiRoadmap || null);
            } else {
                console.log("Firestore listener: No profile document found for user.");
                // No data yet, user is new or hasn't saved anything.
            }
        }, (error) => {
            console.error("Firestore snapshot error:", error);
            setAiError({ title: "Database Error", message: "Could not load your saved progress." });
        });

        return () => {
            console.log("Firestore listener: Detaching snapshot.");
            unsubscribe();
        };

    }, [isAuthReady, firebaseServices.db, firebaseServices.userId]);

    // --- 3. Save Data to Firebase Function ---
    const saveToFirebase = useCallback(async (dataToSave) => {
        if (!isAuthReady || !firebaseServices.db || !firebaseServices.userId) {
            console.error("Save Error: Firebase not ready.");
            setAiError({ title: "Save Error", message: "Could not save progress. Please try again." });
            return;
        }

        console.log(`Saving data for user ${firebaseServices.userId}:`, dataToSave);
        const userDocRef = doc(db, 'artifacts', appId, 'users', firebaseServices.userId, 'profile', 'main');

        try {
            await setDoc(userDocRef, dataToSave, { merge: true });
            console.log("Data saved successfully.");
        } catch (error) {
            console.error("Firebase setDoc error:", error);
            setAiError({ title: "Save Error", message: "Failed to save your progress." });
        }
    }, [isAuthReady, firebaseServices.db, firebaseServices.userId]);


    // --- 4. Gemini AI API Call Function ---
    // This is the core AI engine for the app
    const callGeminiAPI = useCallback(async (prompt, systemInstruction, useGrounding = false) => {
        setAiLoading(true);
        setAiError(null);

        const apiKey = process.env.GEMINI_API_KEY || SOME_GLOBAL_VAR;
        if (!apiKey) {
            setAiError({ title: 'AI Key Missing', message: 'No API key configured for the AI.' });
            setAiLoading(false);
            return null;
        }
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

        const payload = {
            contents: [{ parts: [{ text: prompt }] }],
            systemInstruction: {
                parts: [{ text: systemInstruction }]
            },
            tools: useGrounding ? [{ "google_search": {} }] : [],
        };

        console.log("Calling Gemini API...", payload);

        // Exponential backoff for retries
        let response;
        let retries = 3;
        let delay = 1000;
        for (let i = 0; i < retries; i++) {
            try {
                response = await fetch(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
                    body: JSON.stringify(payload),
                });

                if (response.ok) {
                    break; // Success
                }

                if (response.status === 429 || response.status >= 500) {
                    // Rate limited or server error, wait and retry
                    console.warn(`API call failed with status ${response.status}. Retrying in ${delay}ms...`);
                    await new Promise(res => setTimeout(res, delay));
                    delay *= 2; // Double the delay
                } else {
                    // Other client-side error, don't retry
                    throw new Error(`API Error: ${response.status} ${response.statusText}`);
                }

            } catch (error) {
                console.error("API fetch error:", error);
                if (i === retries - 1) {
                    setAiError({ title: "AI Error", message: "The AI mentor is currently unavailable. Please try again later." });
                    setAiLoading(false);
                    return null;
                }
                await new Promise(res => setTimeout(res, delay));
                delay *= 2;
            }
        }

        if (!response || !response.ok) {
            setAiError({ title: "AI Error", message: "Failed to get a response from the AI mentor." });
            setAiLoading(false);
            return null;
        }

        try {
            const result = await response.json();
            console.log("API Response:", result);
            const candidate = result.candidates?.[0];

            if (candidate && candidate.content?.parts?.[0]?.text) {
                const text = candidate.content.parts[0].text;

                let sources = [];
                const groundingMetadata = candidate.groundingMetadata;
                if (groundingMetadata && groundingMetadata.groundingAttributions) {
                    sources = groundingMetadata.groundingAttributions
                        .map(attribution => ({
                            uri: attribution.web?.uri,
                            title: attribution.web?.title,
                        }))
                        .filter(source => source.uri && source.title);
                }

                setAiLoading(false);
                // Format text as HTML (simple markdown-like replacement for demo)
                let formattedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/\*(.*?)\*/g, '<em>$1</em>')
                    .replace(/^- (.*)$/gm, '<li>$1</li>');

                // wrap consecutive <li> groups with <ul>
                formattedText = formattedText.replace(/(?:<li>.*?<\/li>\s*)+/gs, (match) => `<ul class="list-disc ml-6">${match}</ul>`);
                formattedText = formattedText.replace(/\n/g, '<br />');

                const safeHtml = DOMPurify.sanitize(formattedText);
                setAiRoadmap({ text: safeHtml, sources });

            } else {
                throw new Error("Invalid response structure from AI.");
            }
        } catch (error) {
            console.error("Error parsing AI response:", error);
            setAiError({ title: "AI Response Error", message: "The AI gave an unusual response. Please try again." });
        }

        setAiLoading(false);
        return null;
    }, []);

    // --- 5. AI Action Handlers ---

    /**
     * Called when the quiz is completed
     */
    const handleQuizComplete = useCallback(async (answers) => {
        setUserProfile(answers);
        setAiQuizSuggestions(null); // Clear old suggestions
        setCurrentPage('dashboard'); // Move to dashboard to see results

        const systemPrompt = `You are CareerGuideAI, a friendly and expert career mentor for students. 
A student just finished your personality quiz. Their answers are:
- Interests: ${answers.interests}
- Strengths: ${answers.strengths}
- Preferred Environment: ${answers.environment}
- Core Values: ${answers.lifestyle}

Based **only** on these preferences, suggest 3-4 specific career paths. 
For each path, provide a 2-3 sentence explanation of *why* it fits their profile.
Format the output as a clean list. Do not include a greeting or preamble.
Example:
**Software Engineer:** This fits your 'technical' interest and 'analytical' strength...
**UX/UI Designer:** This combines your 'creative' interest with 'social' empathy...`;

        const prompt = "Please generate my career suggestions.";

        const result = await callGeminiAPI(prompt, systemPrompt, false);
        if (result) {
            // A simple regex to extract the career titles for the buttons
            const careerTitles = [...result.text.matchAll(/<strong>(.*?):<\/strong>/g)].map(match => match[1]);
            setAiQuizSuggestions({ text: result.text, careers: careerTitles });

            // Save the quiz answers
            await saveToFirebase({ userProfile: answers });
        }
    }, [callGeminiAPI, saveToFirebase]);

    /**
     * Generates and saves the main career roadmap
     */
    const handleGenerateRoadmap = useCallback(async (goal) => {
        if (!goal) return;
        setAiRoadmap(null); // Clear old one
        setCurrentPage('roadmap'); // Navigate to roadmap page

        const systemPrompt = `You are CareerGuideAI, a world-class career planner.
A student has chosen a career goal: **${goal}**.
Generate a detailed, step-by-step learning roadmap for them. 
The roadmap should be comprehensive, actionable, and encouraging.
Use Google Search to find the latest, most relevant tools, skills, and courses.

Include the following sections:
1.  **Phase 1: Foundations (0-3 Months):** Core subjects, fundamental concepts, and beginner-friendly resources.
2.  **Phase 2: Core Skills (3-9 Months):** Specific skills, programming languages, software, and tools to learn.
3.  **Phase 3: Building & Specializing (9-18 Months):** Project ideas, areas of specialization, and advanced topics.
4.  **Phase 4: Career Ready (18-24+ Months):** Portfolio building, internship applications, networking tips, and certification recommendations.

Make it look great. Use bolding for sections and bullet points for items.`;

        const prompt = `Generate a 2-year learning roadmap for a student who wants to become a ${goal}.`;

        const result = await callGeminiAPI(prompt, systemPrompt, true); // Use grounding
        if (result) {
            setAiRoadmap(result);
            // Save the goal and the roadmap
            await saveToFirebase({ careerGoal: goal, aiRoadmap: result });
        }
    }, [callGeminiAPI, saveToFirebase]);

    /**
     * Finds curated learning resources
     */
    const handleFindResources = useCallback(async () => {
        if (!careerGoal) return;
        setAiResources(null);

        const systemPrompt = `You are CareerGuideAI, an expert learning curator.
A student (goal: **${careerGoal}**) needs learning resources.
Use Google Search to find 5-7 HIGH-QUALITY, specific, and mostly free resources.
For each resource, provide a brief 1-2 sentence description of what it is and why it's useful.

Include a mix of:
-   Specific YouTube channels or playlists (e.g., "freeCodeCamp's React Course")
-   Top-rated free courses (e.g., "Coursera's Google Data Analytics Certificate")
-   Essential blogs or documentation (e.g., "The React.js official docs")
-   Key GitHub repositories or projects to study.

Format as a clean, bulleted list.`;

        const prompt = `Find the best free learning resources for a student learning to be a ${careerGoal}.`;

        const result = await callGeminiAPI(prompt, systemPrompt, true);
        if (result) {
            setAiResources(result);
        }
    }, [callGeminiAPI, careerGoal]);

    /**
     * Finds job/internship opportunities
     */
    const handleFindJobs = useCallback(async () => {
        if (!careerGoal) return;
        setAiJobs(null);

        const systemPrompt = `You are CareerGuideAI, a proactive job finder.
A student (goal: **${careerGoal}**) is looking for opportunities.
Use Google Search to find 5-7 RECENT and RELEVANT opportunities.
Include a mix of:
-   Internships
-   Entry-level jobs
-   Open-source projects (e.g., "Good first issues on...")
-   Upcoming hackathons or competitions.

For each, list the Role, the Company/Project, and a brief note.`;

        const prompt = `Find entry-level jobs, internships, or open-source projects for a student in ${careerGoal}.`;

        const result = await callGeminiAPI(prompt, systemPrompt, true);
        if (result) {
            setAiJobs(result);
        }
    }, [callGeminiAPI, careerGoal]);


    // --- 6. Page Rendering Logic ---

    const renderPage = () => {
        // If auth isn't ready, show a global loader
        if (!isAuthReady) {
            return (
                <div className="flex h-[80vh] flex-col items-center justify-center">
                    <LoadingSpinner size="12" />
                    <p className="mt-4 text-lg font-medium text-gray-700">Connecting to your profile...</p>
                </div>
            );
        }

        // If no career goal is set, force the quiz
        if (!careerGoal && !aiQuizSuggestions) {
            return (
                <CareerQuiz onQuizComplete={handleQuizComplete} loading={aiLoading} />
            );
        }

        switch (currentPage) {
            case 'dashboard':
                return (
                    <Dashboard
                        careerGoal={careerGoal}
                        setCareerGoal={(goal) => {
                            setCareerGoal(goal); // Optimistic UI update
                            if (goal === null) {
                                // User wants to retake quiz, clear state
                                saveToFirebase({ careerGoal: null, aiRoadmap: null, userProfile: {} });
                                setAiQuizSuggestions(null);
                                setAiRoadmap(null);
                            }
                        }}
                        onGenerateRoadmap={handleGenerateRoadmap}
                        aiLoading={aiLoading && !aiQuizSuggestions} // Only show dashboard loader for quiz
                        aiSuggestions={aiQuizSuggestions}
                        userId={firebaseServices.userId}
                    />
                );
            case 'roadmap':
                return (
                    <Roadmap
                        careerGoal={careerGoal}
                        roadmap={aiRoadmap}
                        onGenerateRoadmap={() => handleGenerateRoadmap(careerGoal)}
                        aiLoading={aiLoading && !aiRoadmap}
                    />
                );
            case 'resources':
                return (
                    <AiFinder
                        title="Learning Resources"
                        description={`Find the best courses, videos, and articles for ${careerGoal}.`}
                        icon={BookOpen}
                        actionText="Find Fresh Resources"
                        careerGoal={careerGoal}
                        onGenerate={handleFindResources}
                        aiLoading={aiLoading && !aiResources}
                        aiResult={aiResources}
                    />
                );
            case 'jobs':
                return (
                    <AiFinder
                        title="Job Opportunities"
                        description={`Find internships and entry-level jobs for ${careerGoal}.`}
                        icon={Briefcase}
                        careerGoal={careerGoal}
                        actionText="Find Opportunities"
                        onGenerate={handleFindJobs}
                        aiLoading={aiLoading && !aiJobs}
                        aiResult={aiJobs}
                    />
                );
            default:
                return <Dashboard />;
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 font-inter">
            <AppHeader
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                careerGoal={careerGoal}
            />
            <main className="mx-auto max-w-7xl p-4 py-6 pb-24 md:pb-6">
                {aiError && (
                    <MessageBox type="error" title={aiError.title}>
                        <p>{aiError.message}</p>
                    </MessageBox>
                )}
                {renderPage()}
            </main>
        </div>
    );
}

