---
title: pratice0
description: GAMES101 练习0
pubDate: 2026-12-07
tags: [GAMES101,cpp,homework ]
draft: false
---
### Description
给定一个点 P=(2,1), 将该点绕原点先逆时针旋转 45◦，再平移 (1,2), 计算出变换后点的坐标（要求用齐次坐标进行计算）。

### Answer
由于题目要求使用齐次坐标进行计算，先需要将二维坐标使用齐次表示，即：
$$P = \begin{pmatrix} 2 \\ 1 \\ 1 \end{pmatrix}$$

然后题目要求将该点绕原点先逆时针旋转45◦,故易得逆时针旋转45◦的齐次矩阵$R$如下：

$$R = \begin{pmatrix} \cos 45^\circ & -\sin 45^\circ & 0 \\ \sin 45^\circ & \cos 45^\circ & 0 \\ 0 & 0 & 1 \end{pmatrix}$$

同理可得平移$(1,2)$的齐次矩阵T如下：
$$T = \begin{pmatrix} 1 & 0 & 1 \\ 0 & 1 & 2 \\ 0 & 0 & 1 \end{pmatrix}$$

先旋转，后平移。因为是列向量右乘，变换顺序从右向左作用，即：
$$P' = T \cdot R \cdot P$$

###  Implement Code
```cpp
#include<iostream>
#include<Eigen/Dense>
#include<Eigen/Geometry>
int main(){
    Eigen::Vector3f P(2.0f,1.0f,1.0f);
    constexpr float PI = 3.1415926f;
    float rad = 45.0f * PI / 180.0f;
    float c = std::cos(rad);
    float s = std::sin(rad);

    Eigen::Matrix3f R;
    R << c,-s,0.0f,
         s, c,0.0f,
         0.0f,0.0f,1.0f;

    Eigen::Matrix3f T;
    T << 1.0f,0.0f,1.0f,
         0.0f,1.0f,2.0f,
         0.0f,0.0f,1.0f;

    Eigen::Vector3f P_new = T * R * P;

    std::cout << "齐次坐标结果：\n" << P_new;
    std::cout << "二维点坐标结果:(" << P_new.x() << "," << P_new.y() << ")" << std::endl;

    return 0;

}
```
Eigen库文档：https://libeigen.gitlab.io/