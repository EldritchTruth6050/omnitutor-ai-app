import os
import time
import json
import random
from flask import Flask, request, jsonify, render_template, send_from_directory
from flask_cors import CORS

app = Flask(__name__, static_folder='static', static_url_path='')
CORS(app)

# In-memory database of STEM problems
PROBLEMS = [
    {
        "id": "calc-01",
        "subject": "Calculus",
        "topic": "Chain Rule & Differentiation",
        "title": "Derivative of Composite Functions",
        "difficulty": "Medium",
        "problem_statement": "Find the derivative of the function \\( f(x) = \\sin(3x^2 + 5x) \\) with respect to \\( x \\).",
        "latex_statement": "f(x) = \\sin(3x^2 + 5x)",
        "initial_code": "# Calculate derivative of sin(3x^2 + 5x)\nimport sympy as sp\n\nx = sp.Symbol('x')\nf = sp.sin(3*x**2 + 5*x)\n\n# Your code here:\nderivative = sp.diff(f, x)\nprint(derivative)",
        "expected_solution": "(6*x + 5)*cos(3*x**2 + 5*x)",
        "hints": [
            "Identify the outer function u = sin(g(x)) and inner function g(x) = 3x^2 + 5x.",
            "Recall the Chain Rule formula: d/dx [f(g(x))] = f'(g(x)) * g'(x).",
            "What is the derivative of sin(u)? What is g'(x) for 3x^2 + 5x?"
        ],
        "common_misconceptions": {
            "cos(3x^2 + 5x)": "You forgot to multiply by the derivative of the inner function (6x + 5).",
            "cos(6x + 5)": "You applied the derivative inside the sine function instead of applying the Chain Rule.",
            "(6x + 5) * sin(3x^2 + 5x)": "The derivative of sin(u) is cos(u), not sin(u)."
        }
    },
    {
        "id": "cs-01",
        "subject": "Computer Science",
        "topic": "Recursion & Trees",
        "title": "Binary Tree Depth Calculator",
        "difficulty": "Hard",
        "problem_statement": "Write a recursive function `max_depth(root)` that returns the maximum depth of a binary tree.",
        "latex_statement": "\\text{Depth}(T) = 1 + \\max(\\text{Depth}(T_{\\text{left}}), \\text{Depth}(T_{\\text{right}}))",
        "initial_code": "class TreeNode:\n    def __init__(self, val=0, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right\n\ndef max_depth(root):\n    # Base case: empty node\n    if not root:\n        return 0\n    \n    # Recursive step: fill in below\n    left_depth = max_depth(root.left)\n    right_depth = max_depth(root.right)\n    \n    return 1 + max(left_depth, right_depth)\n\n# Test\nroot = TreeNode(1, TreeNode(2, TreeNode(4)), TreeNode(3))\nprint(max_depth(root)) # Should print 3",
        "expected_solution": "1 + max(left_depth, right_depth)",
        "hints": [
            "Consider the base case first: what is the depth of an empty tree (None node)?",
            "For any node, its max depth is 1 plus the maximum of its left and right subtrees.",
            "Make sure your recursive calls pass `root.left` and `root.right`."
        ],
        "common_misconceptions": {
            "max(left_depth, right_depth)": "Don't forget to add 1 to account for the current node!",
            "left_depth + right_depth": "We want the maximum height path, not the total node count."
        }
    },
    {
        "id": "phys-01",
        "subject": "Physics",
        "topic": "Kinematics & Dynamics",
        "title": "Projectile Motion Peak Height",
        "difficulty": "Medium",
        "problem_statement": "A projectile is launched from ground level with initial velocity \\( v_0 = 25 \\text{ m/s} \\) at an angle of \\( \\theta = 30^\\circ \\). Calculate its maximum vertical height \\( h_{\\max} \\). (Assume \\( g = 9.8 \\text{ m/s}^2 \\)).",
        "latex_statement": "h_{\\max} = \\frac{(v_0 \\sin\\theta)^2}{2g}",
        "initial_code": "import math\n\nv0 = 25.0 # m/s\ntheta_deg = 30.0 # degrees\ng = 9.8 # m/s^2\n\n# Convert angle to radians\ntheta_rad = math.radians(theta_deg)\n\n# Calculate vertical velocity component\nvy0 = v0 * math.sin(theta_rad)\n\n# Max height calculation:\nh_max = (vy0 ** 2) / (2 * g)\nprint(f'Max Height: {h_max:.2f} m')",
        "expected_solution": "7.97",
        "hints": [
            "What is the vertical velocity component at the peak height of trajectories?",
            "Use the kinematic equation v_y^2 = v_{y0}^2 - 2g(h). At max height, v_y = 0.",
            "Ensure your angle is converted from degrees to radians before calling math.sin()."
        ],
        "common_misconceptions": {
            "31.89": "You used the total velocity v0 instead of the vertical component v0 * sin(30°).",
            "15.94": "Check your denominator: it should be 2*g (19.6), not just g (9.8)."
        }
    }
]

# Student state mock data
STUDENT_MASTERY = {
    "Calculus": {
        "Chain Rule": 0.65,
        "Product & Quotient Rule": 0.82,
        "Integration by Parts": 0.45,
        "Limits & Continuity": 0.90
    },
    "Computer Science": {
        "Recursion": 0.55,
        "Binary Trees": 0.40,
        "Dynamic Programming": 0.30,
        "Time Complexity (Big-O)": 0.85
    },
    "Physics": {
        "Kinematics": 0.75,
        "Newton's Laws": 0.88,
        "Work & Energy": 0.60,
        "Rotational Dynamics": 0.35
    }
}

# Educator dashboard cohort metrics
EDUCATOR_ANALYTICS = {
    "total_students": 142,
    "active_today": 89,
    "avg_socratic_helpfulness": 91.4,
    "cohort_struggle_topics": [
        {"topic": "Chain Rule (Calculus)", "error_rate": 64, "trend": "up", "severity": "high"},
        {"topic": "Tree Recursion Base Cases (CS)", "error_rate": 58, "trend": "up", "severity": "high"},
        {"topic": "Rotational Torque Vectors (Physics)", "error_rate": 45, "trend": "stable", "severity": "medium"},
        {"topic": "Integration by Parts (Calculus)", "error_rate": 41, "trend": "down", "severity": "medium"}
    ],
    "at_risk_students": [
        {"name": "Alex Chen", "id": "ST-902", "struggle_area": "Recursion & Trees", "attempts": 7, "status": "Needs TA Outreach"},
        {"name": "Maya Lin", "id": "ST-881", "struggle_area": "Chain Rule Derivatives", "attempts": 9, "status": "Flagged for Office Hours"},
        {"name": "Jordan Smith", "id": "ST-743", "struggle_area": "Projectile Kinematics", "attempts": 6, "status": "Needs TA Outreach"}
    ]
}

@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

@app.route('/api/problems', methods=['GET'])
def get_problems():
    return jsonify({"success": True, "problems": PROBLEMS})

@app.route('/api/mastery', methods=['GET'])
def get_mastery():
    return jsonify({"success": True, "mastery": STUDENT_MASTERY})

@app.route('/api/educator/analytics', methods=['GET'])
def get_educator_analytics():
    return jsonify({"success": True, "analytics": EDUCATOR_ANALYTICS})

@app.route('/api/evaluator/check-step', methods=['POST'])
def check_step():
    data = request.json or {}
    problem_id = data.get("problem_id")
    student_code_or_math = data.get("content", "").strip()
    
    problem = next((p for p in PROBLEMS if p["id"] == problem_id), None)
    if not problem:
        return jsonify({"success": False, "error": "Problem not found"}), 404
        
    # Check for known misconceptions
    misconception_match = None
    for pattern, explanation in problem.get("common_misconceptions", {}).items():
        if pattern in student_code_or_math:
            misconception_match = explanation
            break
            
    is_correct = problem["expected_solution"] in student_code_or_math
    
    if is_correct:
        response = {
            "success": True,
            "status": "correct",
            "message": "Excellent work! Your step is logically sound and yields the correct mathematical/programmatic result.",
            "mastery_delta": "+5%"
        }
    elif misconception_match:
        response = {
            "success": True,
            "status": "misconception",
            "message": f"Diagnostic Feedback: {misconception_match}",
            "hint_prompt": "Would you like a targeted Socratic hint to fix this specific step?"
        }
    else:
        response = {
            "success": True,
            "status": "partial",
            "message": "Your approach is on the right track, but there is a logic or algebraic oversight in your intermediate step.",
            "hint_prompt": "Click 'Socratic Hint' to examine the underlying theorem."
        }
        
    return jsonify(response)

@app.route('/api/tutor/chat', methods=['POST'])
def socratic_tutor():
    data = request.json or {}
    message = data.get("message", "").strip()
    problem_id = data.get("problem_id")
    hint_tier = data.get("hint_tier", 1)
    
    problem = next((p for p in PROBLEMS if p["id"] == problem_id), PROBLEMS[0])
    
    # Simulate low-latency (<0.8s) Socratic AI response generation
    time.sleep(0.3)
    
    msg_lower = message.lower()
    
    if "hint" in msg_lower or "stuck" in msg_lower or hint_tier >= 1:
        hints = problem.get("hints", [])
        hint_text = hints[min(hint_tier - 1, len(hints) - 1)]
        socratic_response = f"**Socratic Nudge (Tier {hint_tier})**: {hint_text}\n\n*Question for you*: What step happens immediately after applying this rule to your equation?"
    elif "explain" in msg_lower or "concept" in msg_lower:
        socratic_response = f"Let me break down **{problem['topic']}** simply:\n\nThink of this problem like a set of nested Russian dolls. To differentiate or evaluate, we work from the outermost layer to the innermost layer.\n\nWhat is the outermost operation you see in `{problem['latex_statement']}`?"
    elif "answer" in msg_lower or "solution" in msg_lower or "give me" in msg_lower:
        socratic_response = "I can't give you the complete answer directly because discovering it is where real mastery happens! 💡\n\nHowever, let's take it one piece at a time. Tell me: what is the derivative/base-case of the very first component?"
    else:
        socratic_response = f"I see what you're attempting with `{message}`. Let's analyze it together:\n\n1. What theorem or identity applies to **{problem['topic']}** here?\n2. What intermediate variable can we substitute to simplify the math?"
        
    return jsonify({
        "success": True,
        "response": socratic_response,
        "latency_ms": 320,
        "model": "Vertex AI Gemini 1.5 Flash (Socratic Mode)",
        "next_hint_tier": min(hint_tier + 1, 3)
    })

@app.route('/api/educator/generate-ta-report', methods=['POST'])
def generate_ta_report():
    time.sleep(0.4)
    summary = (
        "### 📋 AI TA Office Hours Briefing\n\n"
        "**Top Friction Area**: 64% of students in Calculus Section 02 are struggling with applying the Chain Rule to composite trigonometric functions.\n\n"
        "**Recommended Action Plan**:\n"
        "1. Dedicate the first 15 minutes of tomorrow's lecture to decomposing inner vs. outer functions u(g(x)).\n"
        "2. Conduct a live guided walk-through with student Alex Chen and Maya Lin who have recorded 7+ repeated attempts.\n"
        "3. Assign adaptive Socratic drill set #4 (Chain Rule Foundations) to flagged students."
    )
    return jsonify({"success": True, "report": summary})

if __name__ == '__main__':
    # Ensure static directory exists
    os.makedirs('static', exist_ok=True)
    print("Starting OmniTutor Local Flask Application on http://127.0.0.1:5000 ...")
    app.run(host='127.0.0.1', port=5000, debug=True)
