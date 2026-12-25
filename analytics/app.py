import os
from datetime import datetime, timezone

import pandas as pd
import requests
import streamlit as st
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:5000").rstrip("/")

REQUIRED_TABLES = {
    "learners",
    "roles",
    "skills",
    "role_skills",
    "learner_skills",
    "courses",
    "enrollments",
}


def normalize_database_url(url: str) -> str:
    if url.startswith("postgresql://"):
        return "postgresql+psycopg2://" + url[len("postgresql://") :]
    return url


@st.cache_resource
def get_engine(db_url: str) -> Engine:
    return create_engine(db_url, pool_pre_ping=True)


def run_query(engine: Engine, sql: str) -> pd.DataFrame:
    with engine.connect() as conn:
        return pd.read_sql(text(sql), conn)


def render_login_gate() -> None:
    _, center, _ = st.columns([1, 2, 1])
    with center:
        with st.container(border=True):
            st.title("Smart LMS — Trainer Analytics")
            st.caption("Sign in with a Trainer or Admin account")
            with st.form("analytics_login_form", clear_on_submit=False):
                email = st.text_input("Email", placeholder="trainer@smartlms.local")
                password = st.text_input("Password", type="password")
                submitted = st.form_submit_button("Sign In", use_container_width=True)

            if submitted:
                cleaned_email = email.strip()
                if not cleaned_email or not password:
                    st.error("Please enter both email and password.")
                else:
                    try:
                        resp = requests.post(
                            f"{API_BASE_URL}/api/auth/login",
                            json={"email": cleaned_email, "password": password},
                            timeout=10,
                        )
                    except requests.RequestException:
                        st.error(f"Cannot reach backend API at {API_BASE_URL}")
                    else:
                        if resp.status_code == 200:
                            try:
                                payload = resp.json()
                            except ValueError:
                                payload = {}
                            user = payload.get("user") if isinstance(payload, dict) else None
                            token = payload.get("token") if isinstance(payload, dict) else None
                            role = user.get("role") if isinstance(user, dict) else None
                            if role in ("trainer", "admin") and token:
                                st.session_state["auth_token"] = token
                                st.session_state["auth_user"] = user
                                st.rerun()
                            elif role == "learner":
                                st.error(
                                    "Analytics dashboard is restricted to Trainer and Admin roles."
                                )
                            else:
                                st.error("Invalid credentials")
                        else:
                            message = "Invalid credentials"
                            try:
                                body = resp.json()
                            except ValueError:
                                body = None
                            if isinstance(body, dict):
                                err = body.get("error")
                                if isinstance(err, dict) and err.get("message"):
                                    message = str(err["message"])
                            st.error(message)


def main() -> None:
    st.set_page_config(
        page_title="Smart LMS - Trainer Analytics",
        layout="wide",
    )

    if "auth_token" not in st.session_state:
        st.session_state["auth_token"] = None
    if "auth_user" not in st.session_state:
        st.session_state["auth_user"] = None

    auth_user = st.session_state.get("auth_user")
    if not auth_user:
        render_login_gate()
        st.stop()

    raw_url = os.environ.get(
        "DATABASE_URL",
        "postgresql://lms_user:lms_pass@localhost:5433/smart_lms",
    )
    db_url = normalize_database_url(raw_url)

    try:
        engine = get_engine(db_url)
        existing_tables = set(inspect(engine).get_table_names())
    except SQLAlchemyError as exc:
        st.warning(f"Unable to connect to the Smart LMS database: {exc}")
        st.stop()

    missing_tables = sorted(REQUIRED_TABLES - existing_tables)
    if missing_tables:
        st.warning(
            "Database tables are not initialized yet. Missing: "
            + ", ".join(missing_tables)
        )
        st.stop()

    st.markdown(
        """
        <style>
          .stApp, [data-testid="stAppViewContainer"], [data-testid="stHeader"] {
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background-color: #f8fafc !important;
            color: #0f172a !important;
            color-scheme: light;
          }
          .stApp p, .stApp li, .stApp label, .stApp [data-testid="stCaptionContainer"],
          .stApp [data-testid="stWidgetLabel"] p {
            color: #334155 !important;
          }
          h1 {
            font-size: 1.75rem !important;
            font-weight: 700 !important;
            letter-spacing: -0.02em;
            color: #0f172a !important;
            padding-bottom: 0.25rem;
          }
          h2, h3 {
            color: #0f172a !important;
            font-weight: 600 !important;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 0.35rem;
          }
          div[data-testid="stMetric"] {
            background-color: #ffffff !important;
            border: 1px solid #e2e8f0 !important;
            border-radius: 0.75rem;
            padding: 1rem 1.15rem;
            box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
          }
          div[data-testid="stMetricLabel"], div[data-testid="stMetricLabel"] p {
            color: #64748b !important;
            font-size: 0.78rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.03em;
          }
          div[data-testid="stMetricValue"], div[data-testid="stMetricValue"] div {
            color: #0f172a !important;
          }
          div[data-testid="stMetricDelta"] {
            color: #059669 !important;
          }
          div.stButton > button, div.stDownloadButton > button {
            background-color: #ffffff !important;
            color: #0f172a !important;
            border-radius: 0.5rem;
            padding: 0.45rem 0.95rem;
            font-weight: 600;
            border: 1px solid #cbd5e1 !important;
          }
          div.stButton > button:hover, div.stDownloadButton > button:hover {
            background-color: #f1f5f9 !important;
            border-color: #94a3b8 !important;
          }
        </style>
        """,
        unsafe_allow_html=True,
    )

    header_left, header_actions = st.columns([4, 2])
    with header_left:
        st.title("Smart LMS — Trainer Analytics")
        refreshed_at = datetime.now(timezone.utc).isoformat()
        full_name = str(auth_user.get("full_name", "User"))
        role = str(auth_user.get("role", ""))
        st.caption(f"Signed in as {full_name} ({role}) · Refreshed at {refreshed_at}")
    with header_actions:
        st.write("")
        btn_refresh, btn_logout = st.columns(2)
        with btn_refresh:
            if st.button("Refresh", use_container_width=True):
                st.rerun()
        with btn_logout:
            if st.button("Logout", use_container_width=True):
                st.session_state["auth_token"] = None
                st.session_state["auth_user"] = None
                st.rerun()

    try:
        kpi_df = run_query(
            engine,
            """
            SELECT
                (SELECT COUNT(*)::int FROM learners) AS total_learners,
                (SELECT COUNT(*)::int FROM learners WHERE target_role_id IS NOT NULL) AS learners_with_role,
                (SELECT COUNT(*)::int FROM enrollments) AS total_enrollments,
                (SELECT COUNT(*)::int FROM enrollments WHERE status = 'Completed') AS completed_enrollments
            """,
        )
        top_role_df = run_query(
            engine,
            """
            SELECT r.role_name, COUNT(l.learner_id)::int AS learner_count
            FROM learners l
            JOIN roles r ON r.role_id = l.target_role_id
            GROUP BY r.role_name
            ORDER BY learner_count DESC, r.role_name ASC
            LIMIT 1
            """,
        )
        gaps_df = run_query(
            engine,
            """
            WITH learner_gaps AS (
                SELECT l.learner_id, s.skill_name
                FROM learners l
                JOIN role_skills rs ON rs.role_id = l.target_role_id
                JOIN skills s ON s.skill_id = rs.skill_id
                LEFT JOIN learner_skills ls
                    ON ls.learner_id = l.learner_id
                   AND ls.skill_id = rs.skill_id
                WHERE ls.skill_id IS NULL
                   OR (
                        CASE ls.proficiency
                            WHEN 'Beginner' THEN 1
                            WHEN 'Intermediate' THEN 2
                            WHEN 'Advanced' THEN 3
                            ELSE 0
                        END
                   ) < (
                        CASE rs.required_proficiency
                            WHEN 'Beginner' THEN 1
                            WHEN 'Intermediate' THEN 2
                            WHEN 'Advanced' THEN 3
                            ELSE 0
                        END
                   )
            )
            SELECT skill_name, COUNT(*)::int AS gap_count
            FROM learner_gaps
            GROUP BY skill_name
            ORDER BY gap_count DESC, skill_name ASC
            LIMIT 10
            """,
        )
        status_df = run_query(
            engine,
            """
            SELECT status, COUNT(*)::int AS count
            FROM enrollments
            GROUP BY status
            """,
        )
        custom_roles_df = run_query(
            engine,
            """
            SELECT role_name
            FROM roles
            WHERE is_custom = TRUE
            ORDER BY role_id DESC
            """,
        )
        learners_df = run_query(
            engine,
            """
            WITH skill_stats AS (
                SELECT
                    learner_id,
                    COUNT(*)::int AS skills_count,
                    COUNT(*) FILTER (WHERE verified = TRUE)::int AS verified_count
                FROM learner_skills
                GROUP BY learner_id
            ),
            gap_stats AS (
                SELECT l.learner_id, COUNT(*)::int AS gaps_count
                FROM learners l
                JOIN role_skills rs ON rs.role_id = l.target_role_id
                LEFT JOIN learner_skills ls
                    ON ls.learner_id = l.learner_id
                   AND ls.skill_id = rs.skill_id
                WHERE ls.skill_id IS NULL
                   OR (
                        CASE ls.proficiency
                            WHEN 'Beginner' THEN 1
                            WHEN 'Intermediate' THEN 2
                            WHEN 'Advanced' THEN 3
                            ELSE 0
                        END
                   ) < (
                        CASE rs.required_proficiency
                            WHEN 'Beginner' THEN 1
                            WHEN 'Intermediate' THEN 2
                            WHEN 'Advanced' THEN 3
                            ELSE 0
                        END
                   )
                GROUP BY l.learner_id
            ),
            enrollment_stats AS (
                SELECT
                    learner_id,
                    COUNT(*)::int AS enrollments_count,
                    COUNT(*) FILTER (WHERE status = 'Completed')::int AS completed_count
                FROM enrollments
                GROUP BY learner_id
            )
            SELECT
                l.learner_id,
                l.name,
                COALESCE(l.email, '') AS email,
                COALESCE(r.role_name, 'Unassigned') AS target_role,
                COALESCE(ss.skills_count, 0) AS skills_count,
                COALESCE(ss.verified_count, 0) AS verified_count,
                COALESCE(gs.gaps_count, 0) AS gaps_count,
                COALESCE(es.enrollments_count, 0) AS enrollments_count,
                COALESCE(es.completed_count, 0) AS completed_count,
                CASE
                    WHEN l.initial_gap_count IS NOT NULL AND l.initial_gap_count > 0 THEN
                        ROUND(
                            GREATEST(
                                0,
                                LEAST(
                                    100,
                                    ((l.initial_gap_count - COALESCE(gs.gaps_count, 0))::numeric
                                    / l.initial_gap_count) * 100
                                )
                            ),
                            1
                        )
                    ELSE 0
                END AS progress_pct
            FROM learners l
            LEFT JOIN roles r ON r.role_id = l.target_role_id
            LEFT JOIN skill_stats ss ON ss.learner_id = l.learner_id
            LEFT JOIN gap_stats gs ON gs.learner_id = l.learner_id
            LEFT JOIN enrollment_stats es ON es.learner_id = l.learner_id
            ORDER BY l.learner_id ASC
            """,
        )
        enrollments_detail_df = run_query(
            engine,
            """
            SELECT
                l.name AS learner_name,
                c.title AS course_title,
                s.skill_name,
                e.status,
                e.assessment_score,
                e.updated_at
            FROM enrollments e
            JOIN learners l ON l.learner_id = e.learner_id
            JOIN courses c ON c.course_id = e.course_id
            JOIN skills s ON s.skill_id = c.skill_id
            ORDER BY e.updated_at DESC, e.enrollment_id DESC
            """,
        )
    except SQLAlchemyError as exc:
        st.warning(f"Failed to load analytics data: {exc}")
        st.stop()

    total_learners = int(kpi_df.loc[0, "total_learners"])
    if total_learners == 0:
        st.warning("No learners found in the database yet. Seed or create a learner first.")
        st.stop()

    learners_with_role = int(kpi_df.loc[0, "learners_with_role"])
    total_enrollments = int(kpi_df.loc[0, "total_enrollments"])
    completed_enrollments = int(kpi_df.loc[0, "completed_enrollments"])

    if not top_role_df.empty:
        top_role_name = str(top_role_df.loc[0, "role_name"])
        top_role_count = int(top_role_df.loc[0, "learner_count"])
        top_role_label = f"{top_role_name} ({top_role_count})"
    else:
        top_role_label = "None"

    k1, k2, k3, k4 = st.columns(4)
    k1.metric("Total Learners", total_learners)
    k2.metric("Learners with Target Role", learners_with_role)
    k3.metric("Most In-Demand Role", top_role_label)
    k4.metric(
        "Total Enrollments",
        total_enrollments,
        delta=f"{completed_enrollments} completed",
    )

    st.divider()

    st.subheader("Most Common Skill Gaps")
    if gaps_df.empty:
        st.info("No gaps yet")
    else:
        st.bar_chart(gaps_df.set_index("skill_name")["gap_count"])

    st.divider()

    col_left, col_right = st.columns(2)
    with col_left:
        st.subheader("Enrollment Status Breakdown")
        status_counts = {
            "Not Started": 0,
            "In Progress": 0,
            "Completed": 0,
        }
        for _, row in status_df.iterrows():
            status_name = str(row["status"])
            if status_name in status_counts:
                status_counts[status_name] = int(row["count"])
        breakdown_df = pd.DataFrame(
            [
                {"status": key, "count": val}
                for key, val in status_counts.items()
            ]
        )
        st.dataframe(breakdown_df, hide_index=True, use_container_width=True)

    with col_right:
        st.subheader("Custom Roles")
        custom_count = len(custom_roles_df)
        st.metric("Custom Roles Created", custom_count)
        if custom_count == 0:
            st.caption("No custom roles created yet.")
        else:
            for role_name in custom_roles_df["role_name"].head(5).tolist():
                st.write(f"- {role_name}")

    st.divider()

    st.subheader("Learners Overview")
    st.dataframe(learners_df, hide_index=True, use_container_width=True)

    csv_bytes = learners_df.to_csv(index=False).encode("utf-8")
    st.download_button(
        label="Download Learners Report (CSV)",
        data=csv_bytes,
        file_name="smart_lms_learners_report.csv",
        mime="text/csv",
    )

    st.divider()

    st.subheader("Enrollment Detail")
    learner_options = ["All"] + sorted(
        learners_df["name"].dropna().astype(str).unique().tolist()
    )
    status_options = ["All", "Not Started", "In Progress", "Completed"]

    f1, f2 = st.columns(2)
    with f1:
        selected_learner = st.selectbox("Filter by Learner", learner_options)
    with f2:
        selected_status = st.selectbox("Filter by Status", status_options)

    filtered_enrollments = enrollments_detail_df.copy()
    if selected_learner != "All":
        filtered_enrollments = filtered_enrollments[
            filtered_enrollments["learner_name"] == selected_learner
        ]
    if selected_status != "All":
        filtered_enrollments = filtered_enrollments[
            filtered_enrollments["status"] == selected_status
        ]

    if filtered_enrollments.empty:
        st.info("No enrollments match the selected filters.")
    else:
        st.dataframe(filtered_enrollments, hide_index=True, use_container_width=True)


if __name__ == "__main__":
    main()
