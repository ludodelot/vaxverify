import pandas as pd

# Erlaubte Impfungen in der Apotheke nach Kantonen (Stand: 11.11.2026), pharmaSuisse
# 1 = erlaubt (grün), 0 = nicht erlaubt (rot)
# Zellen mit * (nur Folgeimpfungen) und ">27 Jahre" (VD, HPV) zählen als grün = 1

columns = [
    "Covid-19", "Grippe", "FSME", "Hep. A", "Hep. B", "Hep. AB", "MMR", "dTpa",
    "IPV", "HPV", "Meningokokken", "Pneumokokken", "Herpes Zoster",
    "Varizellen", "RSV", "Tollwut",
]

data = {
    #      Cov Gri FSM HeA HeB HAB MMR dTp IPV HPV Men Pne HZ  Var RSV Tol
    "AG": [1,  1,  1,  1,  1,  1,  0,  1,  1,  0,  0,  0,  1,  0,  0,  0],
    "AI": [1,  1,  1,  1,  1,  1,  0,  1,  1,  1,  1,  1,  1,  0,  0,  1],
    "AR": [1,  1,  1,  1,  1,  1,  0,  1,  1,  1,  1,  1,  1,  0,  0,  1],
    "BE": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "BL": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "BS": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "FR": [1,  1,  1,  0,  0,  0,  1,  1,  0,  0,  0,  0,  0,  0,  0,  0],
    "GE": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0],
    "GL": [1,  1,  1,  1,  1,  1,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0],
    "GR": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1],
    "JU": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1,  1,  0,  0,  0],
    "LU": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "NE": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1],
    "NW": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "OW": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1],
    "SG": [1,  1,  1,  1,  1,  1,  0,  1,  1,  0,  0,  0,  0,  0,  0,  0],
    "SH": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1],
    "SO": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "SZ": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "TG": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1],
    "TI": [1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1,  1,  1,  1,  1,  0],
    "UR": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  1],
    "VD": [1,  1,  1,  1,  1,  1,  1,  1,  0,  1,  0,  0,  1,  0,  0,  0],
    "VS": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
    "ZG": [1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  0,  0],
    "ZH": [1,  1,  1,  1,  1,  1,  0,  1,  1,  1,  1,  1,  1,  0,  1,  1],
}

df = pd.DataFrame.from_dict(data, orient="index", columns=columns)
df.index.name = "Kanton"

# Mindestalter (in allen Kantonen 16 Jahre)
df.insert(0, "Alter", 16)

if __name__ == "__main__":
    pd.set_option("display.width", 200)
    print(df)