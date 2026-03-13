# Nanofluid Thermal Conductivity Calculator

A **React Native mobile application** that calculates the **thermal conductivity of nanofluids (knf)** using a symbolic regression equation derived from experimental data.

The app allows users to input nanoparticle and base fluid parameters, compute **knf**, and visualize the relationship between **base fluid thermal conductivity (kbf)** and **nanofluid thermal conductivity (knf)** using a dynamic graph.

---

## Features

* Input fields for nanofluid parameters
* Automatic **knf calculation**
* **Formula display** for transparency
* **Reset functionality**
* **Interactive graph (kbf vs knf)**
* Clean and responsive mobile UI
* Error handling for invalid inputs

---

## Formula Used

The nanofluid thermal conductivity is calculated using the following symbolic regression equation:

knf =
[k_p,eq * (φ1 + φ2 * ln(T) + 1.8845e-5 * dp)] / ln(k_p,eq)
- 0.0001564 * k_p,eq
+ 1.0001564 * k_bf
- 0.018861352 * ln(T)
+ 4.21081446e-5 / μf

---

## Input Parameters

| Variable | Description                                     |
| -------- | ----------------------------------------------- |
| phi1     | Volume fraction 1                               |
| phi2     | Volume fraction 2                               |
| T        | Temperature                                     |
| dp       | Particle diameter (nm)                          |
| kp_equiv | Equivalent thermal conductivity                 |
| kbf      | Base fluid thermal conductivity                 |
| muf      | Base fluid viscosity                            |

---

## Output

The application calculates:

**knf → Thermal conductivity of the nanofluid**

It also generates a graph showing:

kbf (x-axis) vs knf (y-axis)

This helps visualize how changes in base fluid conductivity influence nanofluid behavior.

---

## Tech Stack

* React Native
* JavaScript
* react-native-chart-kit
* Functional Components
* React Hooks (useState)

---

## Installation

1. Clone the repository

```bash
git clone https://github.com/yourusername/nanofluid-calculator.git
```

2. Navigate to the project folder

```bash
cd nanofluid-calculator
```

3. Install dependencies

```bash
npm install
```

4. Run the app

```bash
npx expo start
```

---

## Project Structure

```
/components
   GraphComponent.js
/screens
   CalculatorScreen.js
/utils
   formula.js
App.js
```

---

## Future Improvements

* Support multiple nanoparticle materials
* Export results as CSV
* Add unit conversion
* Support multiple prediction models
* Add comparison between experimental and predicted values

---

## License

This project is open-source and available under the MIT License.

---

## Author

Yanduru Vishnu Sai Vardhan
B.Tech Computer Science Engineering (Data Science)

---

## Research Background

The equation used in this application was generated using **Symbolic Regression (PySR)** on experimental nanofluid datasets to discover interpretable relationships between thermal conductivity and material parameters.
