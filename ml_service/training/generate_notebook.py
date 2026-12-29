"""Generates ml_service/training/AdmitAI_Training.ipynb using nbformat.

The notebook mirrors train_models.py cleanly so reviewers can inspect and rerun
EDA, cross-validated training across all 7 models, SHAP importance, and verification.
"""

from __future__ import annotations

from pathlib import Path

import nbformat as nbf


def build_notebook() -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook()
    nb.cells = [
        nbf.v4.new_markdown_cell(
            "# AdmitAI — Model Training & Evaluation Notebook\n\n"
            "Trains seven regression models on the real `Admission_Predict_Ver1.1.csv` dataset:\n"
            "Linear Regression, Decision Tree, Random Forest, KNN, SVR, LASSO, and ANN (TensorFlow/Keras).\n\n"
            "**Rules enforced:**\n"
            "- No synthetic fallback data — fails cleanly if `../data/Admission_Predict_Ver1.1.csv` is absent.\n"
            "- Strip spaces from column names and drop `Serial No.`.\n"
            "- Fixed train/test split (`seed=42`, `test_size=0.2`).\n"
            "- Preprocessing fitted on training data only.\n"
            "- Model selection strictly by 5-fold cross-validation RMSE (not test score)."
        ),
        nbf.v4.new_code_cell(
            "from pathlib import Path\n"
            "import json\n"
            "import pandas as pd\n"
            "from IPython.display import Image, display\n\n"
            "from train_models import run_training_pipeline, load_and_clean_dataset\n\n"
            "DATA_PATH = Path('../data/Admission_Predict_Ver1.1.csv')\n"
            "SAVED_DIR = Path('../saved_models')\n"
            "OUTPUTS_DIR = Path('../outputs')\n"
            "assert DATA_PATH.exists(), f'Missing real dataset: {DATA_PATH.resolve()}'"
        ),
        nbf.v4.new_markdown_cell("## 1. Load & Clean Real Dataset"),
        nbf.v4.new_code_cell(
            "df = load_and_clean_dataset(DATA_PATH)\n"
            "print(f'Shape: {df.shape}')\n"
            "df.head()"
        ),
        nbf.v4.new_markdown_cell("## 2. Run Full Training, 5-Fold CV Tuning & Evaluation"),
        nbf.v4.new_code_cell(
            "results_df = run_training_pipeline(\n"
            "    dataset_path=DATA_PATH,\n"
            "    saved_models_dir=SAVED_DIR,\n"
            "    outputs_dir=OUTPUTS_DIR,\n"
            ")\n"
            "results_df"
        ),
        nbf.v4.new_markdown_cell("## 3. EDA & Comparison Visualizations"),
        nbf.v4.new_code_cell(
            "display(Image(filename=str(OUTPUTS_DIR / 'eda_correlation_heatmap.png')))\n"
            "display(Image(filename=str(OUTPUTS_DIR / 'eda_distributions.png')))\n"
            "display(Image(filename=str(OUTPUTS_DIR / 'model_comparison.png')))"
        ),
        nbf.v4.new_markdown_cell("## 4. Selected Model & Global SHAP Summary"),
        nbf.v4.new_code_cell(
            "print((SAVED_DIR / 'best_model_info.txt').read_text(encoding='utf-8'))\n"
            "global_shap = json.loads((SAVED_DIR / 'global_shap_importance.json').read_text(encoding='utf-8'))\n"
            "pd.DataFrame(global_shap['feature_importance'])"
        ),
    ]
    nb.metadata = {
        "kernelspec": {
            "display_name": "Python 3.11 (AdmitAI)",
            "language": "python",
            "name": "python3",
        },
        "language_info": {"name": "python", "version": "3.11"},
    }
    return nb


def main() -> None:
    out_path = Path(__file__).resolve().parent / "AdmitAI_Training.ipynb"
    nb = build_notebook()
    nbf.write(nb, out_path)
    print(f"Wrote notebook: {out_path}")


if __name__ == "__main__":
    main()
