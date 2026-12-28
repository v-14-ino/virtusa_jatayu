import re
from typing import Any

LANGUAGES: list[dict[str, str]] = [
    {"code": "en", "name": "English", "native_name": "English"},
    {"code": "hi", "name": "Hindi", "native_name": "हिंदी"},
    {"code": "ta", "name": "Tamil", "native_name": "தமிழ்"},
    {"code": "te", "name": "Telugu", "native_name": "తెలుగు"},
    {"code": "es", "name": "Spanish", "native_name": "Español"},
    {"code": "fr", "name": "French", "native_name": "Français"},
]

LANGUAGE_MAP: dict[str, dict[str, str]] = {item["code"]: item for item in LANGUAGES}

LOCALIZED_PROMPTS: dict[str, list[str]] = {
    "en": [
        "Explain Smart LMS",
        "What should I learn next?",
        "What are my gaps?",
        "How do I take a quiz?",
    ],
    "hi": [
        "Smart LMS के बारे में विस्तार से बताएं",
        "मुझे आगे क्या सीखना चाहिए?",
        "मेरे स्किल गैप क्या हैं?",
        "क्विज़ कैसे दें?",
    ],
    "ta": [
        "Smart LMS பற்றி விரிவாக விளக்கவும்",
        "அடுத்து நான் என்ன கற்க வேண்டும்?",
        "எனது திறன் இடைவெளிகள் என்ன?",
        "வினாடி வினா எப்படி எழுதுவது?",
    ],
    "te": [
        "Smart LMS గురించి వివరంగా చెప్పండి",
        "నేను తర్వాత ఏమి నేర్చుకోవాలి?",
        "నా నైపుణ్య లోపాలు ఏమిటి?",
        "క్విజ్ ఎలా రాయాలి?",
    ],
    "es": [
        "Explica Smart LMS",
        "¿Qué debería aprender después?",
        "¿Cuáles son mis brechas?",
        "¿Cómo hago un cuestionario?",
    ],
    "fr": [
        "Expliquez Smart LMS",
        "Que devrais-je apprendre ensuite ?",
        "Quels sont mes écarts ?",
        "Comment passer un quiz ?",
    ],
}

KNOWLEDGE_TOPICS: list[dict[str, Any]] = [
    {
        "id": "overview_full",
        "title": "Smart LMS Overview",
        "tags": ["overview", "platform", "features", "roles", "everything", "smart", "lms"],
        "content_en": (
            "Smart LMS is an enterprise skill-gap analysis and learning recommendation platform.\n"
            "- Roles: Learner, Trainer, and Admin — each with a dedicated workspace.\n"
            "- Learner flow: profile -> target role -> skill gaps -> recommendations -> roadmap -> enroll -> quiz -> report/PDF -> AI assistant.\n"
            "- Trainer flow: self-register with specialization and experience -> pending qualifications -> Admin approval -> author/assign approved courses -> view learner progress & PDF.\n"
            "- Admin governance: manage trainers, learners, courses (pending/approved/rejected + visibility), audit logs, and active/inactive accounts.\n"
            "- Analytics dashboard: Streamlit insights for Trainer/Admin with KPIs, common gaps, enrollment breakdown, and CSV export.\n"
            "- Stack: Flask 3 + SQLAlchemy + PostgreSQL 16, React 18 TypeScript Vite Tailwind, Streamlit, Docker Compose (demo credentials are shown on the login page / README)."
        ),
        "translations": {
            "hi": (
                "Smart LMS एक एंटरप्राइज़ स्किल-गैप और लर्निंग रिकमेंडेशन प्लेटफॉर्म है।\n"
                "- भूमिकाएँ: Learner, Trainer और Admin — हर भूमिका का अलग वर्कस्पेस।\n"
                "- लर्नर फ्लो: प्रोफ़ाइल -> टारगेट रोल -> स्किल गैप -> रिकमेंडेशन -> रोडमैप -> एनरोल -> क्विज़ -> रिपोर्ट/PDF -> AI असिस्टेंट।\n"
                "- ट्रेनर और एडमिन: ट्रेनर कोर्स बनाते व असाइन करते हैं; एडमिन योग्यता, कोर्स अनुमोदन, विज़िबिलिटी और ऑडिट लॉग नियंत्रित करते हैं।\n"
                "- एनालिटिक्स: Streamlit डैशबोर्ड पर KPI, कॉमन गैप और CSV एक्सपोर्ट उपलब्ध हैं (डेमो विवरण लॉगिन पेज / README पर देखें)।"
            ),
            "ta": (
                "Smart LMS என்பது நிறுவனத் திறன் இடைவெளி மற்றும் கற்றல் பரிந்துரை தளமாகும்.\n"
                "- பாத்திரங்கள்: Learner, Trainer மற்றும் Admin — ஒவ்வொன்றிற்கும் தனி பணியிடம்.\n"
                "- கற்பவர் செயல்முறை: சுயவிவரம் -> இலக்கு பணி -> திறன் இடைவெளி -> பரிந்துரை -> வழிகாட்டி வரைபடம் -> சேர்க்கை -> வினாடி வினா -> அறிக்கை/PDF -> AI உதவியாளர்.\n"
                "- பயிற்சியாளர் & நிர்வாகி: பயிற்சியாளர் பாடங்களை உருவாக்கி ஒதுக்குவார்; நிர்வாகி தகுதி, பாட ஒப்புதல், பார்வை நிலை மற்றும் தணிக்கை பதிவுகளை நிர்வகிப்பார்.\n"
                "- பகுப்பாய்வு: Streamlit டாஷ்போர்டில் KPI, திறன் இடைவெளிகள் மற்றும் CSV ஏற்றுமதி உள்ளது (டெமோ விவரங்கள் லாகின் பக்கம் / README-இல்)."
            ),
            "te": (
                "Smart LMS అనేది ఎంటర్‌ప్రైజ్ స్కిల్-గ్యాప్ మరియు లెర్నింగ్ రికమండేషన్ ప్లాట్‌ఫామ్.\n"
                "- పాత్రలు: Learner, Trainer మరియు Admin — ప్రతిదానికి ప్రత్యేక వర్క్‌స్పేస్.\n"
                "- లెర్నర్ ఫ్లో: ప్రొఫైల్ -> టార్గెట్ రోల్ -> స్కిల్ గ్యాప్స్ -> సిఫార్సులు -> రోడ్‌మ్యాప్ -> ఎన్‌రోల్ -> క్విజ్ -> రిపోర్ట్/PDF -> AI అసిస్టెంట్.\n"
                "- ట్రైనర్ & అడ్మిన్: ట్రైనర్ కోర్సులను రూపొందించి కేటాయిస్తారు; అడ్మిన్ అర్హతలు, కోర్సు ఆమోదం, విజిబిలిటీ మరియు ఆడిట్ లాగ్‌లను నియంత్రిస్తారు.\n"
                "- అనలిటిక్స్: Streamlit డాష్‌బోర్డ్‌లో KPIలు, కామన్ గ్యాప్స్ మరియు CSV ఎగుమతి ఉంటాయి (డెమో వివరాలు లాగిన్ పేజీ / README లో ఉన్నాయి)."
            ),
            "es": (
                "Smart LMS es una plataforma empresarial de análisis de brechas de habilidades y recomendación de aprendizaje.\n"
                "- Roles: Learner, Trainer y Admin, cada uno con su propio espacio de trabajo.\n"
                "- Flujo del estudiante: perfil -> rol objetivo -> brechas -> recomendaciones -> hoja de ruta -> inscripción -> cuestionario -> informe/PDF -> asistente AI.\n"
                "- Trainer y Admin: los formadores crean y asignan cursos aprobados; los administradores gestionan aprobaciones, visibilidad y registros de auditoría.\n"
                "- Analítica: panel Streamlit con KPIs, brechas frecuentes y exportación CSV (las credenciales demo están en la página de inicio de sesión / README)."
            ),
            "fr": (
                "Smart LMS est une plateforme d'analyse des écarts de compétences et de recommandation de formation.\n"
                "- Rôles : Learner, Trainer et Admin, chacun disposant d'un espace dédié.\n"
                "- Parcours apprenant : profil -> rôle cible -> écarts -> recommandations -> feuille de route -> inscription -> quiz -> rapport/PDF -> assistant IA.\n"
                "- Trainer et Admin : les formateurs créent et assignent des cours approuvés ; les administrateurs gèrent les approbations, la visibilité et l'audit.\n"
                "- Analytique : tableau de bord Streamlit avec KPI, écarts courants et export CSV (les identifiants de démo figurent sur la page de connexion / README)."
            ),
        },
    },
    {
        "id": "learner_features",
        "title": "Learner Portal Features",
        "tags": ["learner", "profile", "skills", "gaps", "recommendations", "enroll"],
        "content_en": (
            "Learner Portal features:\n"
            "- Profile & Skills: add/update current skills (Beginner/Intermediate/Advanced) and choose a seeded or custom target role via the role resolver.\n"
            "- Gap Analysis: compare current proficiency against role requirements.\n"
            "- Recommendations & Roadmap: browse gap and elective courses and follow prerequisite-ordered learning steps.\n"
            "- Report & Quiz: update course status/score manually or take auto-graded MCQs, and download a PDF report.\n"
            "- AI Assistant: upload/paste a resume for skill extraction or chat with the grounded AI Career Coach."
        ),
        "translations": {
            "hi": (
                "लर्नर पोर्टल की सुविधाएँ:\n"
                "- प्रोफ़ाइल और कौशल: वर्तमान कौशल जोड़ें और कैटलॉग या कस्टम टारगेट रोल चुनें।\n"
                "- गैप एनालिसिस, रिकमेंडेशन और रोडमैप: आवश्यक कौशल के विरुद्ध कमी देखें और क्रमबद्ध कोर्स फॉलो करें।\n"
                "- क्विज़ और PDF रिपोर्ट: ऑटो-ग्रेडेड क्विज़ दें या मैनुअल स्कोर दर्ज करें और PDF रिपोर्ट डाउनलोड करें।\n"
                "- AI असिस्टेंट: रेज़्यूमे विश्लेषक और करियर कोच चैट का उपयोग करें।"
            ),
            "ta": (
                "கற்பவர் போர்டல் அம்சங்கள்:\n"
                "- சுயவிவரம் மற்றும் திறன்கள்: தற்போதைய திறன்களைச் சேர்த்து இலக்கு பணியைத் தேர்ந்தெடுக்கவும்.\n"
                "- இடைவெளி பகுப்பாய்வு மற்றும் வழிகாட்டி வரைபடம்: தேவையான திறன்களையும் பரிந்துரைக்கப்பட்ட பாடங்களையும் பார்க்கவும்.\n"
                "- வினாடி வினா மற்றும் PDF அறிக்கை: வினாடி வினா எழுதி PDF அறிக்கையைப் பதிவிறக்கவும்.\n"
                "- AI உதவியாளர்: ரெஸ்யூம் பகுப்பாய்வு மற்றும் தொழில் வழிகாட்டி உரையாடல்."
            ),
            "te": (
                "లెర్నర్ పోర్టల్ ఫీచర్లు:\n"
                "- ప్రొఫైల్ & నైపుణ్యాలు: ప్రస్తుత నైపుణ్యాలను జోడించి టార్గెట్ రోల్ ఎంచుకోండి.\n"
                "- గ్యాప్ అనాలిసిస్ & రోడ్‌మ్యాప్: లోపాలను గుర్తించి క్రమబద్ధమైన కోర్సులను అనుసరించండి.\n"
                "- క్విజ్ & PDF రిపోర్ట్: ఆటో-గ్రేడెడ్ క్విజ్ రాయండి లేదా మాన్యువల్ స్కోర్ నమోదు చేసి PDF డౌన్‌లోడ్ చేయండి.\n"
                "- AI అసిస్టెంట్: రెజ్యూమె విశ్లేషణ మరియు కెరీర్ కోచ్ చాట్ ఉపయోగించండి."
            ),
            "es": (
                "Funciones del portal Learner:\n"
                "- Perfil y habilidades: gestiona tus competencias y elige un rol objetivo del catálogo o personalizado.\n"
                "- Brechas, recomendaciones y hoja de ruta: identifica habilidades faltantes y sigue pasos ordenados por prerrequisitos.\n"
                "- Cuestionarios y PDF: realiza evaluaciones automáticas o manuales y descarga tu informe PDF.\n"
                "- Asistente AI: analiza tu currículum y chatea con el coach de carrera."
            ),
            "fr": (
                "Fonctionnalités du portail Learner :\n"
                "- Profil et compétences : gérez vos niveaux et sélectionnez un rôle cible standard ou personnalisé.\n"
                "- Écarts, recommandations et feuille de route : identifiez les lacunes et suivez les étapes ordonnées.\n"
                "- Quiz et rapport PDF : passez des quiz notés automatiquement ou saisissez un score manuel, puis téléchargez le PDF.\n"
                "- Assistant IA : analysez votre CV et échangez avec le coach carrière."
            ),
        },
    },
    {
        "id": "trainer_features",
        "title": "Trainer Workspace Features",
        "tags": ["trainer", "qualification", "authoring", "assign", "pending", "course"],
        "content_en": (
            "Trainer Workspace features:\n"
            "- Self-registration with specialization, years of experience, and requested skill qualifications (start as pending).\n"
            "- Approved-only gating: trainers can author and assign courses only for Admin-approved skills within their approved level.\n"
            "- Course workflow: submit courses (pending), edit own pending/rejected courses (resets to pending), approved courses cannot be edited.\n"
            "- Assign approved & visible courses to active learners and inspect learner progress slide-overs + PDF downloads."
        ),
        "translations": {
            "hi": (
                "ट्रेनर वर्कस्पेस की सुविधाएँ:\n"
                "- विशेषज्ञता, अनुभव और अनुरोधित कौशल योग्यता के साथ सेल्फ-रजिस्ट्रेशन (योग्यता प्रारंभ में pending रहती है)।\n"
                "- केवल Admin द्वारा स्वीकृत कौशल और स्तर पर कोर्स बनाने व असाइन करने की अनुमति।\n"
                "- कोर्स वर्कफ़्लो: pending/rejected कोर्स संपादित कर पुनः सबमिट कर सकते हैं; approved कोर्स संपादित नहीं होते।\n"
                "- सक्रिय लर्नर्स को कोर्स असाइन करें और उनकी प्रगति व PDF रिपोर्ट देखें।"
            ),
            "ta": (
                "பயிற்சியாளர் பணியிட அம்சங்கள்:\n"
                "- சிறப்புத் துறை, அனுபவம் மற்றும் தகுதிகளுடன் சுய பதிவு (தகுதிகள் முதலில் pending நிலை).\n"
                "- நிர்வாகி ஒப்புதல் பெற்ற திறன்களில் மட்டுமே பாடங்களை உருவாக்கவும் ஒதுக்கவும் முடியும்.\n"
                "- pending/rejected பாடங்களைத் திருத்தி மீண்டும் சமர்ப்பிக்கலாம்; approved பாடங்களைத் திருத்த முடியாது.\n"
                "- கற்பவர் முன்னேற்றப் பலகை மற்றும் PDF பதிவிறக்கம்."
            ),
            "te": (
                "ట్రైనర్ వర్క్‌స్పేస్ ఫీచర్లు:\n"
                "- స్పెషలైజేషన్, అనుభవం మరియు అర్హతలతో సెల్ఫ్-రిజిస్ట్రేషన్ (అర్హతలు మొదట pending లో ఉంటాయి).\n"
                "- అడ్మిన్ ఆమోదించిన నైపుణ్యాలకు మాత్రమే కోర్సులు సృష్టించడం మరియు కేటాయించడం సాధ్యమవుతుంది.\n"
                "- pending/rejected కోర్సులను సవరించవచ్చు; approved కోర్సులు లాక్ చేయబడతాయి.\n"
                "- లెర్నర్ ప్రోగ్రెస్ మరియు PDF రిపోర్ట్ చూడవచ్చు."
            ),
            "es": (
                "Funciones de Trainer Workspace:\n"
                "- Autorregistro con especialización, experiencia y cualificaciones solicitadas (estado inicial pendiente).\n"
                "- Solo los skills aprobados por Admin permiten crear o asignar cursos.\n"
                "- Flujo de cursos: se pueden editar cursos pendientes o rechazados; los aprobados quedan bloqueados.\n"
                "- Asignación de cursos visibles y vista detallada del progreso del estudiante con PDF."
            ),
            "fr": (
                "Fonctionnalités de Trainer Workspace :\n"
                "- Auto-inscription avec spécialisation, expérience et qualifications demandées (en attente au départ).\n"
                "- Seules les compétences approuvées par l'Admin permettent de créer ou d'assigner des cours.\n"
                "- Flux de cours : modification possible pour pending/rejected uniquement ; les cours approuvés sont verrouillés.\n"
                "- Attribution aux apprenants actifs et suivi détaillé avec téléchargement PDF."
            ),
        },
    },
    {
        "id": "admin_features",
        "title": "Admin Workspace Features",
        "tags": ["admin", "overview", "trainers", "learners", "audit", "management"],
        "content_en": (
            "Admin Workspace features:\n"
            "- Overview KPIs: total users, active/inactive trainers and learners, course approval counts, visible courses, and enrollments.\n"
            "- Trainers management: create/update trainers, edit specialization/experience, toggle active status, approve/reject qualifications with notes.\n"
            "- Learners management: create/update learners, update target role, toggle active status.\n"
            "- Courses moderation: filter by status/visibility, approve pending/rejected, reject pending with note, toggle visibility on approved courses.\n"
            "- Audit Logs: inspect recent governance actions with actor details."
        ),
        "translations": {
            "hi": (
                "एडमिन वर्कस्पेस की सुविधाएँ:\n"
                "- ओवरव्यू KPI: कुल उपयोगकर्ता, सक्रिय/निष्क्रिय ट्रेनर व लर्नर, कोर्स स्थिति और एनरोलमेंट संख्या।\n"
                "- ट्रेनर और लर्नर प्रबंधन: खाते बनाना/अपडेट करना, सक्रिय स्थिति बदलना और योग्यता स्वीकार/अस्वीकार करना।\n"
                "- कोर्स मॉडरेशन: कोर्स स्वीकृत/अस्वीकृत करें और स्वीकृत कोर्स की विज़िबिलिटी नियंत्रित करें।\n"
                "- ऑडिट लॉग: सभी गवर्नेंस गतिविधियों का विवरण देखें।"
            ),
            "ta": (
                "நிர்வாகி பணியிட அம்சங்கள்:\n"
                "- KPI சுருக்கம்: மொத்த பயனர்கள், பயிற்சியாளர்கள், கற்பவர்கள், பாட நிலை மற்றும் சேர்க்கைகள்.\n"
                "- பயிற்சியாளர் & கற்பவர் மேலாண்மை: உருவாக்கம், திருத்தம், செயல்நிலை மற்றும் தகுதி ஒப்புதல்/நிராகரிப்பு.\n"
                "- பாடக் கட்டுப்பாடு: ஒப்புதல், நிராகரிப்பு மற்றும் பார்வை நிலை மாற்றம்.\n"
                "- தணிக்கை பதிவுகள்: அனைத்து நிர்வாக நடவடிக்கைகளையும் கண்காணிக்கலாம்."
            ),
            "te": (
                "అడ్మిన్ వర్క్‌స్పేస్ ఫీచర్లు:\n"
                "- KPI ఓవర్‌వ్యూ: మొత్తం యూజర్లు, ట్రైనర్లు, లెర్నర్లు, కోర్సు స్థితి మరియు ఎన్‌రోల్‌మెంట్లు.\n"
                "- ట్రైనర్ & లెర్నర్ నిర్వహణ: ఖాతాల సృష్టి/మార్పు, యాక్టివ్ స్థితి మరియు అర్హతల ఆమోదం/తిరస్కరణ.\n"
                "- కోర్సు మోడరేషన్: కోర్సుల ఆమోదం/తిరస్కరణ మరియు విజిబిలిటీ నియంత్రణ.\n"
                "- ఆడిట్ లాగ్స్: పాలనా చర్యలను ట్రాక్ చేయవచ్చు."
            ),
            "es": (
                "Funciones de Admin Workspace:\n"
                "- Panel KPI: usuarios totales, formadores/estudiantes activos, estado de cursos e inscripciones.\n"
                "- Gestión de trainers y learners: alta, edición, activación y revisión de cualificaciones con notas.\n"
                "- Moderación de cursos: aprobar, rechazar con motivo y cambiar visibilidad de cursos aprobados.\n"
                "- Registros de auditoría: seguimiento completo de acciones de gobernanza."
            ),
            "fr": (
                "Fonctionnalités d'Admin Workspace :\n"
                "- Vue KPI : utilisateurs, formateurs/apprenants actifs, statuts des cours et inscriptions.\n"
                "- Gestion des formateurs et apprenants : création, mise à jour, activation et validation des qualifications.\n"
                "- Modération des cours : approbation, refus motivé et gestion de la visibilité.\n"
                "- Journaux d'audit : traçabilité complète des actions de gouvernance."
            ),
        },
    },
    {
        "id": "governance",
        "title": "Governance & Security Model",
        "tags": ["governance", "rbac", "approval", "reject", "visibility", "hidden", "audit", "security"],
        "content_en": (
            "Smart LMS governance rules:\n"
            "- Strict DB-backed RBAC and active-user checks on every JWT request; deactivating a user immediately invalidates existing tokens.\n"
            "- Approval state machine: approve only from pending/rejected; reject only from pending; visibility toggle only when approved.\n"
            "- Hiding an approved course blocks new learner enrollments and trainer assignments while preserving existing enrollments and verified skills.\n"
            "- Governance mutations are recorded in audit logs without storing passwords, tokens, API keys, or raw resume text."
        ),
        "translations": {
            "hi": (
                "Smart LMS गवर्नेंस और सुरक्षा नियम:\n"
                "- हर JWT अनुरोध पर डेटाबेस आधारित RBAC और सक्रिय उपयोगकर्ता जांच होती है।\n"
                "- अप्रूवल स्टेट मशीन: pending/rejected से approve; केवल pending से reject; visibility केवल approved पर।\n"
                "- कोर्स छुपाने पर नए एनरोलमेंट/असाइनमेंट रुक जाते हैं पर पुराने रिकॉर्ड सुरक्षित रहते हैं।\n"
                "- ऑडिट लॉग में पासवर्ड, टोकन या API कुंजी कभी सेव नहीं होती।"
            ),
            "ta": (
                "Smart LMS ஆளுமை மற்றும் பாதுகாப்பு விதிகள்:\n"
                "- ஒவ்வொரு JWT கோரிக்கையிலும் தரவுத்தள RBAC மற்றும் பயனர் செயல்நிலை சரிபார்க்கப்படும்.\n"
                "- ஒப்புதல் நிலை: pending/rejected மட்டும் approve; pending மட்டும் reject; approved மட்டும் visibility மாற்றம்.\n"
                "- பாடத்தை மறைத்தால் புதிய சேர்க்கைகள் தடுக்கப்படும், பழைய சேர்க்கைகள் பாதுகாக்கப்படும்.\n"
                "- தணிக்கை பதிவுகளில் கடவுச்சொல் அல்லது API சாவிகள் சேமிக்கப்படாது."
            ),
            "te": (
                "Smart LMS పాలన మరియు భద్రతా నియమాలు:\n"
                "- ప్రతి JWT అభ్యర్థనలో డేటాబేస్ ఆధారిత RBAC మరియు యాక్టివ్ యూజర్ తనిఖీ జరుగుతుంది.\n"
                "- ఆమోద నియమాలు: pending/rejected నుండి approve; pending నుండి మాత్రమే reject; approved పైనే visibility.\n"
                "- కోర్సు దాచినప్పుడు కొత్త ఎన్‌రోల్‌మెంట్లు ఆగిపోతాయి, పాత రికార్డులు సురక్షితంగా ఉంటాయి.\n"
                "- ఆడిట్ లాగ్‌లలో పాస్‌వర్డ్‌లు లేదా API కీలు ఎప్పుడూ నిల్వ చేయబడవు."
            ),
            "es": (
                "Reglas de gobernanza y seguridad:\n"
                "- RBAC respaldado por base de datos y comprobación de usuario activo en cada solicitud JWT.\n"
                "- Máquina de estados: aprobar solo desde pending/rejected; rechazar solo pending; visibilidad solo en cursos aprobados.\n"
                "- Ocultar un curso bloquea nuevas inscripciones y asignaciones pero conserva las existentes.\n"
                "- La auditoría nunca almacena contraseñas, tokens ni claves API."
            ),
            "fr": (
                "Règles de gouvernance et de sécurité :\n"
                "- RBAC vérifié en base de données et contrôle du compte actif à chaque requête JWT.\n"
                "- Cycle d'approbation : approuver depuis pending/rejected ; refuser depuis pending ; visibilité sur approved uniquement.\n"
                "- Masquer un cours bloque les nouvelles inscriptions tout en préservant les existantes.\n"
                "- Les journaux d'audit ne contiennent ni mots de passe, ni jetons, ni clés API."
            ),
        },
    },
    {
        "id": "roadmap",
        "title": "Personalized Learning Roadmap",
        "tags": ["roadmap", "prerequisite", "hours", "weeks", "order", "plan"],
        "content_en": (
            "The Learning Roadmap orders open skill gaps using prerequisite rules (for example: Python & Statistics before Machine Learning, JavaScript before React, Docker before Kubernetes).\n"
            "- Selects one primary approved & visible course per missing skill.\n"
            "- Estimates total study hours and weeks at 5 hours/week (0 weeks when no gaps remain).\n"
            "- Lists completed skills skipped and any unavailable_gap_skills if no visible course exists."
        ),
        "translations": {
            "hi": (
                "लर्निंग रोडमैप आपकी स्किल गैप को प्री-रिक्विजिट क्रम में व्यवस्थित करता है (जैसे ML से पहले Python व Statistics)।\n"
                "- प्रत्येक गैप के लिए एक स्वीकृत व उपलब्ध कोर्स चुना जाता है।\n"
                "- 5 घंटे/सप्ताह की दर से कुल घंटे और सप्ताह का अनुमान लगाया जाता है।\n"
                "- पूरे हो चुके कौशल छोड़े जाते हैं और अनुपलब्ध गैप कौशल अलग दिखाए जाते हैं।"
            ),
            "ta": (
                "கற்றல் வழிகாட்டி வரைபடம் முன்நிபந்தனைகளின்படி திறன் இடைவெளிகளை வரிசைப்படுத்துகிறது (உதாரணம்: ML-க்கு முன் Python மற்றும் Statistics).\n"
                "- ஒவ்வொரு இடைவெளிக்கும் ஒரு ஒப்புதல் பெற்ற பாடம் தேர்ந்தெடுக்கப்படும்.\n"
                "- வாரத்திற்கு 5 மணிநேரம் என்ற கணக்கில் மொத்த மணிநேரமும் வாரங்களும் கணக்கிடப்படும்.\n"
                "- முடித்த திறன்கள் தவிர்க்கப்படும்."
            ),
            "te": (
                "లెర్నింగ్ రోడ్‌మ్యాప్ ముందస్తు అవసరాల ప్రకారం స్కిల్ గ్యాప్‌లను క్రమబద్ధీకరిస్తుంది (ఉదా: ML కి ముందు Python మరియు Statistics).\n"
                "- ప్రతి గ్యాప్‌కు ఆమోదించిన ఒక ప్రధాన కోర్సును ఎంచుకుంటుంది.\n"
                "- వారానికి 5 గంటల చొప్పున మొత్తం గంటలు మరియు వారాలను అంచనా వేస్తుంది.\n"
                "- పూర్తయిన నైపుణ్యాలు మినహాయించబడతాయి."
            ),
            "es": (
                "La hoja de ruta ordena tus brechas según prerrequisitos (por ejemplo, Python y Statistics antes de Machine Learning).\n"
                "- Selecciona un curso aprobado y visible por cada habilidad pendiente.\n"
                "- Calcula horas totales y semanas estimadas a un ritmo de 5 horas/semana.\n"
                "- Omite habilidades ya completadas y marca brechas sin curso visible."
            ),
            "fr": (
                "La feuille de route classe vos écarts selon les prérequis (ex. Python et Statistics avant Machine Learning).\n"
                "- Choisit un cours approuvé et visible par compétence manquante.\n"
                "- Estime les heures totales et les semaines à raison de 5 heures/semaine.\n"
                "- Ignore les compétences déjà validées et signale les écarts sans cours visible."
            ),
        },
    },
    {
        "id": "quiz",
        "title": "Assessment Quiz Engine",
        "tags": ["quiz", "assessment", "test", "mcq", "score", "pass", "retake", "verify"],
        "content_en": (
            "Auto-graded Assessment Quiz Engine:\n"
            "- Currently seeded with 3 MCQs each for the 4 primary Data Analyst core courses: Python, SQL, Statistics, and Power BI.\n"
            "- Open Report -> click 'Take Quiz' on an enrolled course (other courses fall back to manual score entry).\n"
            "- Default pass threshold is 60%. Passing marks the enrollment Completed and verifies the skill rank-safely (never downgrades).\n"
            "- Retakes record a new attempt in history without lowering a higher Completed score or un-verifying a skill."
        ),
        "translations": {
            "hi": (
                "ऑटो-ग्रेडेड क्विज़ इंजन:\n"
                "- वर्तमान में Python, SQL, Statistics और Power BI के मुख्य कोर्स के लिए 3-3 MCQ उपलब्ध हैं।\n"
                "- Report पेज पर जाकर एनरोल्ड कोर्स पर 'Take Quiz' दबाएँ (अन्य कोर्स में मैनुअल स्कोर दर्ज करें)।\n"
                "- पास थ्रेशोल्ड 60% है; पास होने पर एनरोलमेंट Completed और स्किल verified हो जाती है।\n"
                "- री-टेक करने पर उच्च स्कोर या सत्यापित कौशल कभी कम नहीं होता।"
            ),
            "ta": (
                "தானியங்கி மதிப்பீட்டு வினாடி வினா:\n"
                "- தற்போது Python, SQL, Statistics மற்றும் Power BI முதன்மை பாடங்களுக்கு தலா 3 MCQ உள்ளன.\n"
                "- Report பக்கத்தில் உள்ள 'Take Quiz' பொத்தானை அழுத்தவும் (மற்ற பாடங்களுக்கு கைமுறை மதிப்பெண்).\n"
                "- தேர்ச்சி வரம்பு 60%; தேர்ச்சி பெற்றால் திறன் சரிபார்க்கப்படும்.\n"
                "- மறுதேர்வு எடுத்தாலும் உங்கள் உயர்ந்த மதிப்பெண் குறையாது."
            ),
            "te": (
                "ఆటో-గ్రేడెడ్ క్విజ్ ఇంజిన్:\n"
                "- ప్రస్తుతం Python, SQL, Statistics మరియు Power BI ప్రధాన కోర్సులకు తలా 3 MCQలు ఉన్నాయి.\n"
                "- Report పేజీలో 'Take Quiz' క్లిక్ చేయండి (ఇతర కోర్సులకు మాన్యువల్ స్కోర్).\n"
                "- పాస్ థ్రెషోల్డ్ 60%; పాస్ అయితే ఎన్‌రోల్‌మెంట్ Completed మరియు నైపుణ్యం verified అవుతుంది.\n"
                "- మళ్లీ రాసినా మీ అత్యధిక స్కోర్ లేదా వెరిఫైడ్ నైపుణ్యం తగ్గదు."
            ),
            "es": (
                "Motor de cuestionarios autocalificados:\n"
                "- Actualmente incluye 3 preguntas MCQ para los cursos principales de Python, SQL, Statistics y Power BI.\n"
                "- Abre Report y haz clic en 'Take Quiz' (los demás cursos usan entrada manual de puntuación).\n"
                "- El umbral de aprobación es 60%; aprobar marca el curso como Completed y verifica la habilidad.\n"
                "- Repetir el cuestionario guarda un nuevo intento sin bajar una puntuación más alta."
            ),
            "fr": (
                "Moteur de quiz à correction automatique :\n"
                "- Inclut actuellement 3 QCM pour les cours principaux Python, SQL, Statistics et Power BI.\n"
                "- Ouvrez Report puis cliquez sur 'Take Quiz' (les autres cours restent en saisie manuelle).\n"
                "- Le seuil de réussite est de 60 % ; réussir marque le cours Completed et vérifie la compétence.\n"
                "- Repasser le quiz enregistre une tentative sans jamais réduire un meilleur score."
            ),
        },
    },
    {
        "id": "reports_pdf",
        "title": "Progress Report & PDF Export",
        "tags": ["report", "pdf", "download", "export", "progress", "summary"],
        "content_en": (
            "Consolidated Progress Report & PDF Export:\n"
            "- Displays overall gap-closure progress, current/verified skills, open gaps, roadmap preview, and interactive enrollments.\n"
            "- Click 'Download PDF Report' to export a structured A4 ReportLab PDF (smartlms_report_<id>.pdf) with headers, tables, footer, and page numbers.\n"
            "- Handles null target role and zero-gap learners cleanly without displaying fake 100% progress."
        ),
        "translations": {
            "hi": (
                "प्रोग्रेस रिपोर्ट और PDF एक्सपोर्ट:\n"
                "- इसमें कुल प्रगति, सत्यापित कौशल, ओपन गैप, रोडमैप प्रीव्यू और एनरोलमेंट तालिकाएँ दिखती हैं।\n"
                "- 'Download PDF Report' से A4 PDF (smartlms_report_<id>.pdf) पेज नंबर सहित डाउनलोड करें।\n"
                "- बिना टारगेट रोल वाले लर्नर के लिए सुरक्षित खाली अवस्था दिखाई जाती है।"
            ),
            "ta": (
                "முன்னேற்ற அறிக்கை மற்றும் PDF ஏற்றுமதி:\n"
                "- மொத்த முன்னேற்றம், சரிபார்க்கப்பட்ட திறன்கள், இடைவெளிகள் மற்றும் பாட சேர்க்கைகளைக் காட்டும்.\n"
                "- 'Download PDF Report' மூலம் A4 PDF அறிக்கையைப் பதிவிறக்கலாம்.\n"
                "- இலக்கு பணி இல்லாத கற்பவர்களுக்குத் தெளிவான காலி நிலை காட்டப்படும்."
            ),
            "te": (
                "ప్రోగ్రెస్ రిపోర్ట్ మరియు PDF ఎగుమతి:\n"
                "- మొత్తం పురోగతి, వెరిఫైడ్ నైపుణ్యాలు, గ్యాప్స్ మరియు ఎన్‌రోల్‌మెంట్లను చూపిస్తుంది.\n"
                "- 'Download PDF Report' ద్వారా A4 PDF రిపోర్ట్ డౌన్‌లోడ్ చేసుకోవచ్చు.\n"
                "- టార్గెట్ రోల్ లేని వారికి ఖాళీ స్థితి సురక్షితంగా కనిపిస్తుంది."
            ),
            "es": (
                "Informe consolidado y exportación PDF:\n"
                "- Muestra el progreso de brechas, habilidades verificadas, brechas abiertas, vista de hoja de ruta e inscripciones.\n"
                "- 'Download PDF Report' genera un PDF A4 con tablas, pie de página y numeración.\n"
                "- Maneja limpiamente el caso de rol objetivo nulo sin mostrar 100% falso."
            ),
            "fr": (
                "Rapport consolidé et export PDF :\n"
                "- Affiche la progression, les compétences vérifiées, les écarts ouverts, l'aperçu de la feuille de route et les inscriptions.\n"
                "- 'Download PDF Report' génère un PDF A4 structuré avec pied de page et numéros de page.\n"
                "- Gère proprement l'absence de rôle cible sans afficher un faux 100 %."
            ),
        },
    },
    {
        "id": "ai_assistant",
        "title": "AI Assistant (Resume Analyzer & Coach)",
        "tags": ["ai", "resume", "cv", "ats", "upload", "chat", "chatbot", "coach", "assistant", "llm", "rag", "language"],
        "content_en": (
            "Smart LMS AI Assistant includes two tools:\n"
            "- Resume Analyzer: upload PDF/TXT/MD/CSV (max 2 MB, 15 pages) or paste text to extract skills with evidence, proficiency, confidence, best-fit roles, gaps, match score, and rank-safe 'Apply Selected Skills'. Raw resume text is never stored or logged.\n"
            "- AI Chat Coach: grounded in your skills, gaps, roadmap, progress, and resume summary, plus the Smart LMS RAG knowledge base across 6 languages (en, hi, ta, te, es, fr). Supports optional OpenAI-compatible, Gemini, or Ollama LLM providers with automatic offline local fallback."
        ),
        "translations": {
            "hi": (
                "Smart LMS AI असिस्टेंट में दो टूल हैं:\n"
                "- रेज़्यूमे विश्लेषक: PDF/TXT/MD/CSV अपलोड करें (2 MB, 15 पेज) या टेक्स्ट पेस्ट करें; कौशल, मैच स्कोर और सुझाव पाएँ (कच्चा रेज़्यूमे सेव नहीं होता)।\n"
                "- AI चैट कोच: आपकी प्रोफ़ाइल और Smart LMS नॉलेज बेस पर आधारित, 6 भाषाओं और वैकल्पिक LLM (ऑफ़लाइन फ़ॉलबैक सहित) के साथ।"
            ),
            "ta": (
                "Smart LMS AI உதவியாளரில் இரண்டு கருவிகள் உள்ளன:\n"
                "- ரெஸ்யூம் பகுப்பாய்வி: PDF/TXT/MD/CSV பதிவேற்றி (2 MB, 15 பக்கங்கள்) திறன்கள், பொருத்த மதிப்பெண் மற்றும் பரிந்துரைகளைப் பெறலாம்.\n"
                "- AI சாட் கோச்: உங்கள் முன்னேற்றம் மற்றும் அறிவுத் தளத்தின் அடிப்படையில் 6 மொழிகளிலும் விருப்ப LLM ஆதரவுடனும் செயல்படும்."
            ),
            "te": (
                "Smart LMS AI అసిస్టెంట్‌లో రెండు టూల్స్ ఉన్నాయి:\n"
                "- రెజ్యూమె అనలైజర్: PDF/TXT/MD/CSV అప్‌లోడ్ చేసి (2 MB, 15 పేజీలు) నైపుణ్యాలు, మ్యాచ్ స్కోర్ మరియు సూచనలు పొందవచ్చు.\n"
                "- AI చాట్ కోచ్: మీ ప్రొఫైల్ మరియు Smart LMS నాలెడ్జ్ బేస్ ఆధారంగా 6 భాషల్లో ఆఫ్‌లైన్ ఫాల్‌బ్యాక్‌తో పనిచేస్తుంది."
            ),
            "es": (
                "El asistente AI de Smart LMS ofrece dos herramientas:\n"
                "- Analizador de CV: sube PDF/TXT/MD/CSV (2 MB, 15 páginas) o pega texto para extraer habilidades, puntuación y sugerencias sin guardar el texto bruto.\n"
                "- AI Chat Coach: basado en tu perfil y la base de conocimiento RAG en 6 idiomas, con proveedor LLM opcional y respaldo local offline."
            ),
            "fr": (
                "L'assistant IA Smart LMS comprend deux outils :\n"
                "- Analyseur de CV : importez PDF/TXT/MD/CSV (2 Mo, 15 pages) ou collez du texte pour extraire compétences, score et conseils sans stocker le texte brut.\n"
                "- AI Chat Coach : ancré dans votre profil et la base RAG en 6 langues, avec LLM optionnel et repli local hors ligne."
            ),
        },
    },
    {
        "id": "analytics",
        "title": "Trainer & Admin Analytics Dashboard",
        "tags": ["analytics", "dashboard", "streamlit", "cohort", "csv", "metrics", "kpi"],
        "content_en": (
            "The Streamlit Analytics Dashboard (port 8501) is restricted to Trainer and Admin logins.\n"
            "- Displays 4 cohort KPIs, top 10 most common skill gaps chart, enrollment status breakdown, and custom roles.\n"
            "- Includes Learners Overview table, filtered Enrollment Detail table, and CSV report download."
        ),
        "translations": {
            "hi": (
                "Streamlit एनालिटिक्स डैशबोर्ड (पोर्ट 8501) केवल Trainer और Admin लॉगिन के लिए है।\n"
                "- 4 KPI, शीर्ष 10 स्किल गैप चार्ट, एनरोलमेंट स्थिति और कस्टम रोल दिखाता है।\n"
                "- लर्नर्स ओवरव्यू, फ़िल्टर योग्य विवरण और CSV डाउनलोड की सुविधा है।"
            ),
            "ta": (
                "Streamlit பகுப்பாய்வு டாஷ்போர்டு (போர்ட் 8501) Trainer மற்றும் Admin கணக்குகளுக்கு மட்டுமே.\n"
                "- 4 KPI, முதல் 10 திறன் இடைவெளி வரைபடம் மற்றும் சேர்க்கை விவரங்களைக் காட்டும்.\n"
                "- CSV அறிக்கை பதிவிறக்கம் உள்ளது."
            ),
            "te": (
                "Streamlit అనలిటిక్స్ డాష్‌బోర్డ్ (పోర్ట్ 8501) Trainer మరియు Admin లకు మాత్రమే.\n"
                "- 4 KPIలు, టాప్ 10 స్కిల్ గ్యాప్స్ చార్ట్ మరియు ఎన్‌రోల్‌మెంట్ వివరాలను చూపుతుంది.\n"
                "- CSV రిపోర్ట్ డౌన్‌లోడ్ సౌకర్యం ఉంది."
            ),
            "es": (
                "El panel Streamlit Analytics (puerto 8501) es exclusivo para Trainer y Admin.\n"
                "- Incluye 4 KPIs, gráfico de las 10 brechas más comunes, estados de inscripción y roles personalizados.\n"
                "- Permite filtrar detalles y exportar el resumen en CSV."
            ),
            "fr": (
                "Le tableau de bord Streamlit Analytics (port 8501) est réservé aux rôles Trainer et Admin.\n"
                "- Affiche 4 KPI, le top 10 des écarts de compétences, la répartition des inscriptions et les rôles personnalisés.\n"
                "- Propose des filtres détaillés et un export CSV."
            ),
        },
    },
    {
        "id": "tech_stack",
        "title": "Technology Stack & Architecture",
        "tags": ["tech", "stack", "architecture", "docker", "flask", "react", "postgres", "ci", "logging"],
        "content_en": (
            "Smart LMS Architecture (4 Docker Compose services):\n"
            "- Backend: Flask 3, SQLAlchemy 2, Flask-JWT-Extended, ReportLab, pypdf, PostgreSQL 16 (port 5000; DB host port 5433).\n"
            "- Frontend: React 18, TypeScript strict, Vite 5, Tailwind CSS 3.4, Axios, lucide-react (port 3000).\n"
            "- Analytics: Streamlit + SQLAlchemy + pandas (port 8501).\n"
            "- Quality: pytest, Vitest, Playwright E2E, GitHub Actions CI, pre-commit hooks, and X-Request-Id JSON structured access logs."
        ),
        "translations": {
            "hi": (
                "Smart LMS तकनीकी स्टैक (4 Docker Compose सेवाएँ):\n"
                "- बैकएंड: Flask 3, SQLAlchemy, JWT, ReportLab, pypdf, PostgreSQL 16 (पोर्ट 5000; DB 5433)।\n"
                "- फ्रंटएंड: React 18, TypeScript, Vite, Tailwind CSS (पोर्ट 3000)।\n"
                "- एनालिटिक्स: Streamlit (पोर्ट 8501) और pytest/Vitest/Playwright CI व स्ट्रक्चर्ड लॉगिंग।"
            ),
            "ta": (
                "Smart LMS தொழில்நுட்ப அடுக்கு (4 Docker Compose சேவைகள்):\n"
                "- பின்புலம்: Flask 3, SQLAlchemy, JWT, PostgreSQL 16 (போர்ட் 5000; DB 5433).\n"
                "- முன்புலம்: React 18, TypeScript, Vite, Tailwind CSS (போர்ட் 3000).\n"
                "- பகுப்பாய்வு: Streamlit (போர்ட் 8501) மற்றும் pytest/Vitest/Playwright CI."
            ),
            "te": (
                "Smart LMS టెక్ స్టాక్ (4 Docker Compose సర్వీసులు):\n"
                "- బ్యాక్‌ఎండ్: Flask 3, SQLAlchemy, JWT, PostgreSQL 16 (పోర్ట్ 5000; DB 5433).\n"
                "- ఫ్రంట్‌ఎండ్: React 18, TypeScript, Vite, Tailwind CSS (పోర్ట్ 3000).\n"
                "- అనలిటిక్స్: Streamlit (పోర్ట్ 8501) మరియు pytest/Vitest/Playwright CI."
            ),
            "es": (
                "Stack tecnológico de Smart LMS (4 servicios Docker Compose):\n"
                "- Backend: Flask 3, SQLAlchemy, JWT, ReportLab, pypdf, PostgreSQL 16 (puerto 5000; DB 5433).\n"
                "- Frontend: React 18, TypeScript, Vite, Tailwind CSS (puerto 3000).\n"
                "- Analítica: Streamlit (puerto 8501), con pruebas pytest/Vitest/Playwright y logs JSON con X-Request-Id."
            ),
            "fr": (
                "Stack technique de Smart LMS (4 services Docker Compose) :\n"
                "- Backend : Flask 3, SQLAlchemy, JWT, ReportLab, pypdf, PostgreSQL 16 (port 5000 ; DB 5433).\n"
                "- Frontend : React 18, TypeScript, Vite, Tailwind CSS (port 3000).\n"
                "- Analytique : Streamlit (port 8501), tests pytest/Vitest/Playwright, CI et logs JSON X-Request-Id."
            ),
        },
    },
    {
        "id": "getting_started",
        "title": "Getting Started & Seeded Accounts",
        "tags": ["start", "setup", "run", "login", "accounts", "install", "docker"],
        "content_en": (
            "Getting started with Smart LMS:\n"
            "- Run: docker compose build && docker compose up -d\n"
            "- URLs: Frontend http://localhost:3000 | API http://localhost:5000/api/health | Analytics http://localhost:8501\n"
            "- Seeded accounts: admin@smartlms.local, trainer@smartlms.local, and alex@example.com (demo credentials are shown on the login page / README).\n"
            "- Stop safely (preserving database volume): docker compose down"
        ),
        "translations": {
            "hi": (
                "Smart LMS शुरू करने के चरण:\n"
                "- चलाएँ: docker compose build && docker compose up -d\n"
                "- पोर्ट: Frontend 3000, API 5000, Analytics 8501।\n"
                "- सीडेड खाते: admin@smartlms.local, trainer@smartlms.local और alex@example.com (डेमो पासवर्ड लॉगिन पेज / README पर देखें)।\n"
                "- रोकने के लिए: docker compose down"
            ),
            "ta": (
                "Smart LMS தொடங்குதல்:\n"
                "- இயக்குக: docker compose build && docker compose up -d\n"
                "- முகவரிகள்: Frontend 3000, API 5000, Analytics 8501.\n"
                "- கணக்குகள்: admin@smartlms.local, trainer@smartlms.local, alex@example.com (டெமோ கடவுச்சொற்கள் லாகின் பக்கம் / README-இல்).\n"
                "- நிறுத்த: docker compose down"
            ),
            "te": (
                "Smart LMS ప్రారంభించడం:\n"
                "- రన్: docker compose build && docker compose up -d\n"
                "- పోర్ట్‌లు: Frontend 3000, API 5000, Analytics 8501.\n"
                "- ఖాతాలు: admin@smartlms.local, trainer@smartlms.local, alex@example.com (డెమో పాస్‌వర్డ్‌లు లాగిన్ పేజీ / README లో).\n"
                "- ఆపడానికి: docker compose down"
            ),
            "es": (
                "Primeros pasos con Smart LMS:\n"
                "- Ejecuta: docker compose build && docker compose up -d\n"
                "- URLs: Frontend 3000, API 5000, Analytics 8501.\n"
                "- Cuentas demo: admin@smartlms.local, trainer@smartlms.local y alex@example.com (las contraseñas demo están en la página de login / README).\n"
                "- Detener conservando datos: docker compose down"
            ),
            "fr": (
                "Démarrer avec Smart LMS :\n"
                "- Lancez : docker compose build && docker compose up -d\n"
                "- URLs : Frontend 3000, API 5000, Analytics 8501.\n"
                "- Comptes initiaux : admin@smartlms.local, trainer@smartlms.local et alex@example.com (les mots de passe de démo sont affichés sur la page de connexion / README).\n"
                "- Arrêter en gardant les données : docker compose down"
            ),
        },
    },
    {
        "id": "faqs",
        "title": "Frequently Asked Questions",
        "tags": ["faq", "faqs", "how", "help", "configure", "question"],
        "content_en": (
            "Common Smart LMS actions:\n"
            "- Set target role: Profile -> search or resolve a custom role -> confirm.\n"
            "- Enroll & quiz: Recommendations -> Enroll -> Report -> Take Quiz (for Python/SQL/Statistics/Power BI) or Update score manually.\n"
            "- Download PDF: Report -> Download PDF Report.\n"
            "- Request trainer account: Register -> Trainer -> enter specialization, experience, and skills (Admin approves in Trainers tab).\n"
            "- Hide course: Admin -> Courses -> toggle visibility on an approved course.\n"
            "- Configure LLM: set LLM_PROVIDER (openai/gemini/ollama) and API key env vars; defaults safely to offline local knowledge."
        ),
        "translations": {
            "hi": (
                "सामान्य प्रश्न (FAQ):\n"
                "- टारगेट रोल सेट करें: Profile -> रोल चुनें या कस्टम रोल जोड़ें।\n"
                "- क्विज़ व PDF: Report -> 'Take Quiz' या 'Download PDF Report'।\n"
                "- ट्रेनर खाता: Register -> Trainer चुनें (Admin अनुमति देता है)।\n"
                "- LLM सेटअप: LLM_PROVIDER और API कुंजी env वेरिएबल सेट करें; बिना कुंजी के ऑफ़लाइन मोड काम करता है।"
            ),
            "ta": (
                "அடிக்கடி கேட்கப்படும் கேள்விகள்:\n"
                "- இலக்கு பணி: Profile -> பணியைத் தேடவும் அல்லது தனிப்பயன் பணியைச் சேர்க்கவும்.\n"
                "- வினாடி வினா & PDF: Report -> 'Take Quiz' / 'Download PDF Report'.\n"
                "- பயிற்சியாளர் கணக்கு: Register -> Trainer.\n"
                "- LLM அமைப்பு: LLM_PROVIDER env மாறிகளை அமைக்கவும்; இல்லாவிட்டால் ஆஃப்லைன் அறிவுத் தளம் இயங்கும்."
            ),
            "te": (
                "సాధారణ ప్రశ్నలు:\n"
                "- టార్గెట్ రోల్: Profile లో ఎంచుకోండి లేదా కస్టమ్ రోల్ జోడించండి.\n"
                "- క్విజ్ & PDF: Report -> 'Take Quiz' / 'Download PDF Report'.\n"
                "- ట్రైనర్ ఖాతా: Register -> Trainer ఎంచుకోండి.\n"
                "- LLM కాన్ఫిగరేషన్: LLM_PROVIDER env వేరియబుల్స్ సెట్ చేయండి; లేకుంటే ఆఫ్‌లైన్ మోడ్ పనిచేస్తుంది."
            ),
            "es": (
                "Preguntas frecuentes:\n"
                "- Definir rol objetivo: Profile -> buscar o resolver un rol personalizado.\n"
                "- Cuestionario y PDF: Report -> 'Take Quiz' o 'Download PDF Report'.\n"
                "- Cuenta de formador: Register -> Trainer (aprobado por Admin).\n"
                "- Configurar LLM: define LLM_PROVIDER y la clave API en variables de entorno; sin clave funciona en modo local offline."
            ),
            "fr": (
                "Questions fréquentes :\n"
                "- Définir le rôle cible : Profile -> rechercher ou créer un rôle personnalisé.\n"
                "- Quiz et PDF : Report -> 'Take Quiz' ou 'Download PDF Report'.\n"
                "- Compte formateur : Register -> Trainer (validé par Admin).\n"
                "- Configurer un LLM : renseignez LLM_PROVIDER et la clé API en variables d'environnement ; sinon le mode local hors ligne prend le relais."
            ),
        },
    },
]

_STOPWORDS = {
    "the", "a", "an", "is", "are", "to", "of", "in", "on", "for", "how",
    "do", "i", "my", "what", "explain", "about", "please", "can", "you",
    "me", "and", "or", "with", "smart", "lms", "tell", "give", "show",
}

_SYNONYM_BONUSES: dict[str, list[str]] = {
    "platform": ["overview_full"],
    "overview": ["overview_full"],
    "features": ["overview_full", "learner_features"],
    "roles": ["overview_full", "learner_features", "trainer_features", "admin_features"],
    "everything": ["overview_full"],
    "quiz": ["quiz"],
    "assessment": ["quiz"],
    "test": ["quiz"],
    "mcq": ["quiz"],
    "pdf": ["reports_pdf"],
    "report": ["reports_pdf"],
    "download": ["reports_pdf"],
    "resume": ["ai_assistant"],
    "cv": ["ai_assistant"],
    "ats": ["ai_assistant"],
    "upload": ["ai_assistant"],
    "chat": ["ai_assistant"],
    "chatbot": ["ai_assistant"],
    "coach": ["ai_assistant"],
    "assistant": ["ai_assistant"],
    "admin": ["admin_features", "governance"],
    "governance": ["governance"],
    "approve": ["governance", "admin_features"],
    "reject": ["governance", "admin_features"],
    "audit": ["governance", "admin_features"],
    "visibility": ["governance", "admin_features"],
    "trainer": ["trainer_features"],
    "qualification": ["trainer_features"],
    "course": ["trainer_features"],
    "pending": ["trainer_features", "governance"],
    "roadmap": ["roadmap"],
    "prerequisite": ["roadmap"],
    "weeks": ["roadmap"],
    "hours": ["roadmap"],
    "analytics": ["analytics"],
    "dashboard": ["analytics"],
    "streamlit": ["analytics"],
    "cohort": ["analytics"],
    "tech": ["tech_stack"],
    "stack": ["tech_stack"],
    "docker": ["tech_stack", "getting_started"],
    "flask": ["tech_stack"],
    "react": ["tech_stack"],
    "start": ["getting_started"],
    "setup": ["getting_started"],
    "run": ["getting_started"],
    "accounts": ["getting_started"],
    "login": ["getting_started"],
    "faq": ["faqs"],
}

_ES_KEYWORDS = {
    "qué", "que", "cómo", "como", "explicar", "explícame", "explica",
    "funciones", "para", "los", "las", "el", "la", "sobre", "aprende",
    "aprender", "brechas", "cuáles", "cuales", "cuestionario",
}

_FR_KEYWORDS = {
    "le", "les", "des", "comment", "expliquer", "expliquez", "fonctions",
    "pour", "est", "sur", "apprendre", "quoi", "écarts", "ecarts", "quels",
    "devrais", "ensuite", "passer",
}


def detect_language(text: str) -> str:
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    if re.search(r"[\u0B80-\u0BFF]", text):
        return "ta"
    if re.search(r"[\u0C00-\u0C7F]", text):
        return "te"

    tokens = re.findall(r"[a-zA-ZÀ-ÿ]+", text.lower())
    es_hits = sum(1 for tok in tokens if tok in _ES_KEYWORDS)
    fr_hits = sum(1 for tok in tokens if tok in _FR_KEYWORDS)

    if es_hits >= 2 and es_hits >= fr_hits:
        return "es"
    if fr_hits >= 2 and fr_hits > es_hits:
        return "fr"
    return "en"


def get_language_name(lang_code: str) -> str:
    entry = LANGUAGE_MAP.get(lang_code)
    return entry["name"] if entry else "English"


def get_localized_prompts(lang_code: str) -> list[str]:
    return list(LOCALIZED_PROMPTS.get(lang_code, LOCALIZED_PROMPTS["en"]))


def get_topic_translation(topic: dict[str, Any], lang: str) -> str:
    if lang == "en":
        return str(topic["content_en"])
    translations = topic.get("translations") or {}
    translated = str(translations.get(lang) or "").strip()
    return translated if translated else str(topic["content_en"])


def retrieve_topics(query: str, top_k: int = 4) -> list[dict[str, Any]]:
    raw_tokens = re.findall(r"[a-z0-9]+", query.lower())
    tokens = [tok for tok in raw_tokens if tok not in _STOPWORDS and len(tok) > 1]

    scores: dict[str, int] = {}
    for topic in KNOWLEDGE_TOPICS:
        tid = str(topic["id"])
        title_tokens = set(re.findall(r"[a-z0-9]+", str(topic["title"]).lower()))
        tag_tokens = {str(t).lower() for t in topic.get("tags", [])}
        content_tokens = set(re.findall(r"[a-z0-9]+", str(topic["content_en"]).lower()))

        score = 0
        for tok in tokens:
            if tok in title_tokens:
                score += 3
            if tok in tag_tokens:
                score += 2
            if tok in content_tokens:
                score += 1
        scores[tid] = score

    for tok in raw_tokens:
        for tid in _SYNONYM_BONUSES.get(tok, []):
            scores[tid] = scores.get(tid, 0) + 4

    ranked = sorted(
        KNOWLEDGE_TOPICS,
        key=lambda t: (-scores.get(str(t["id"]), 0), KNOWLEDGE_TOPICS.index(t)),
    )
    matched = [t for t in ranked if scores.get(str(t["id"]), 0) > 0][:top_k]

    if not matched and re.search(r"\b(lms|platform|smart|everything|overview)\b", query.lower()):
        overview = next(
            (t for t in KNOWLEDGE_TOPICS if t["id"] == "overview_full"),
            KNOWLEDGE_TOPICS[0],
        )
        return [overview]

    return matched
